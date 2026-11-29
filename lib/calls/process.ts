import "server-only";

import { analyzeCall } from "@/lib/ai/call-analyzer";
import { transcribeAudio } from "@/lib/ai/transcription";
import { now } from "@/lib/clock";
import type { MatrixSkill } from "@/lib/domain/call-analysis";
import { sendEmail } from "@/lib/email/send";
import { callAnalysisReadyEmail } from "@/lib/email/templates";
import { createServiceClient } from "@/lib/supabase/service";

export const CALLS_BUCKET = "appels";

/** Crée l'espace de stockage privé des appels s'il n'existe pas encore (normalement créé par la migration). */
export async function ensureCallsBucket(): Promise<void> {
  const db = createServiceClient();
  const { data } = await db.storage.getBucket(CALLS_BUCKET);
  if (data) return;
  const { error } = await db.storage.createBucket(CALLS_BUCKET, {
    public: false,
    fileSizeLimit: 104857600,
  });
  if (error && !/already exists/i.test(error.message)) {
    console.error("[analyse appel] espace de stockage", error.message);
  }
}

/**
 * Transcrit puis analyse un appel envoyé. Lancé après la réponse au manager (`after`),
 * une fois ses droits et l'option IA contrôlés par l'action serveur.
 * Écrit avec la clé serveur : le bilan de l'IA ne peut pas être modifié par un utilisateur.
 */
export async function processCallAnalysis(analysisId: string): Promise<void> {
  const db = createServiceClient();
  const fail = async (message: string) => {
    await db.from("call_analyses").update({ status: "echec", error: message }).eq("id", analysisId);
  };

  try {
    const { data: analysis } = await db
      .from("call_analyses")
      .select("id, organization_id, subject_membership_id, audio_path, status")
      .eq("id", analysisId)
      .maybeSingle();
    if (!analysis || analysis.status !== "en_cours") return;
    if (!analysis.audio_path)
      return fail("Le fichier audio est introuvable. Envoyez-le à nouveau.");

    const { data: signed, error: signError } = await db.storage
      .from(CALLS_BUCKET)
      .createSignedUrl(analysis.audio_path, 3600);
    if (signError || !signed)
      return fail("Le fichier audio est introuvable. Envoyez-le à nouveau.");

    const transcription = await transcribeAudio(signed.signedUrl);
    if (!transcription.ok) return fail(transcription.error);

    const [{ data: org }, { data: member }, { data: skillRows }] = await Promise.all([
      db.from("organizations").select("name").eq("id", analysis.organization_id).single(),
      db
        .from("memberships")
        .select("profiles(first_name)")
        .eq("id", analysis.subject_membership_id)
        .single(),
      db
        .from("skills")
        .select("id, name, statement, active, competencies!inner(name, active)")
        .eq("organization_id", analysis.organization_id)
        .eq("active", true),
    ]);
    const skills: MatrixSkill[] = (skillRows ?? [])
      .filter((s) => s.competencies.active)
      .map((s) => ({
        id: s.id,
        name: s.name,
        statement: s.statement,
        competencyName: s.competencies.name,
      }));

    const analysisResult = await analyzeCall({
      organizationName: org?.name ?? "",
      repFirstName: member?.profiles?.first_name ?? "le commercial",
      skills,
      transcript: transcription.transcript,
    });
    if (!analysisResult.ok) return fail(analysisResult.error);
    const { result } = analysisResult;

    await db.from("call_analysis_transcripts").upsert({
      analysis_id: analysis.id,
      organization_id: analysis.organization_id,
      transcript: transcription.transcript,
    });
    await db.from("call_analysis_scores").delete().eq("analysis_id", analysis.id);
    if (result.scores.length > 0) {
      const { error: scoresError } = await db.from("call_analysis_scores").insert(
        result.scores.map((s) => ({
          analysis_id: analysis.id,
          organization_id: analysis.organization_id,
          skill_id: s.skill_id,
          proposed_score: s.score,
          justification: s.justification,
        })),
      );
      if (scoresError) throw scoresError;
    }
    const { error } = await db
      .from("call_analyses")
      .update({
        status: "a_valider",
        error: null,
        summary: result.summary,
        strengths: result.strengths,
        improvements: result.improvements,
        duration_seconds: transcription.durationSeconds,
        analyzed_at: now().toISOString(),
      })
      .eq("id", analysis.id);
    if (error) throw error;
    await notifyAnalysisReady(analysis.id);
  } catch (error) {
    console.error("[analyse appel] traitement", error);
    await fail("L'analyse n'a pas abouti. Réessayez dans quelques minutes.");
  }
}

function appUrl(): string {
  return (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

/**
 * Bilan prêt : on prévient l'autre personne du débrief. Appel envoyé par le commercial → ses
 * managers ; appel envoyé par le manager → le commercial. Un échec d'email ne bloque rien.
 */
export async function notifyAnalysisReady(analysisId: string): Promise<void> {
  try {
    const db = createServiceClient();
    const { data: analysis } = await db
      .from("call_analyses")
      .select(
        "id, organization_id, call_date, author_user_id, organizations!inner(slug), memberships!inner(id, user_id, team_id, profiles!inner(first_name, last_name, email))",
      )
      .eq("id", analysisId)
      .maybeSingle();
    if (!analysis) return;
    const rep = analysis.memberships;
    const link = `${appUrl()}/e/${analysis.organizations.slug}/appels/${analysis.id}`;
    const callDate = new Date(`${analysis.call_date}T12:00:00Z`).toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "long",
    });
    const { data: author } = analysis.author_user_id
      ? await db
          .from("profiles")
          .select("first_name, last_name")
          .eq("id", analysis.author_user_id)
          .maybeSingle()
      : { data: null };
    const uploaderName = author ? `${author.first_name} ${author.last_name}` : "Première Ligne";
    const repName = `${rep.profiles.first_name} ${rep.profiles.last_name}`;

    if (analysis.author_user_id === rep.user_id) {
      if (!rep.team_id) return;
      const { data: managers } = await db
        .from("team_managers")
        .select("memberships!inner(active, profiles!inner(first_name, email))")
        .eq("team_id", rep.team_id);
      for (const m of managers ?? []) {
        if (!m.memberships.active) continue;
        await sendEmail({
          to: m.memberships.profiles.email,
          ...callAnalysisReadyEmail({
            firstName: m.memberships.profiles.first_name,
            repName,
            uploaderName,
            callDate,
            link,
          }),
          template: "appel.bilan_pret",
          organizationId: analysis.organization_id,
        });
      }
    } else {
      await sendEmail({
        to: rep.profiles.email,
        ...callAnalysisReadyEmail({
          firstName: rep.profiles.first_name,
          repName: null,
          uploaderName,
          callDate,
          link,
        }),
        template: "appel.bilan_pret",
        organizationId: analysis.organization_id,
      });
    }
  } catch (error) {
    console.error("[analyse appel] notification", error);
  }
}

/** Supprime le fichier audio d'une analyse (validation, suppression, ou délai dépassé). */
export async function deleteCallAudio(analysisId: string, audioPath: string | null): Promise<void> {
  const db = createServiceClient();
  if (audioPath) {
    const { error } = await db.storage.from(CALLS_BUCKET).remove([audioPath]);
    if (error) console.error("[analyse appel] suppression audio", error.message);
  }
  await db
    .from("call_analyses")
    .update({ audio_path: null, audio_deleted_at: now().toISOString() })
    .eq("id", analysisId);
}
