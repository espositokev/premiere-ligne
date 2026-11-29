"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";

import { callAnalysisAvailable } from "@/lib/ai/call-analyzer";
import { transcriptionAvailable } from "@/lib/ai/transcription";
import { audit } from "@/lib/audit";
import { requireUser } from "@/lib/auth/current-user";
import { getOrgContext } from "@/lib/auth/org-context";
import {
  CALLS_BUCKET,
  deleteCallAudio,
  ensureCallsBucket,
  processCallAnalysis,
} from "@/lib/calls/process";
import { loadAiAccess, recordAiUsage } from "@/lib/data/ai-usage";
import { audioExtension, MAX_AUDIO_BYTES } from "@/lib/domain/call-analysis";
import { formError, formSuccess, UNEXPECTED_ERROR, type FormState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { fieldErrors, uuidSchema } from "@/lib/validation/schemas";

const COACH_ROLES = new Set(["manager", "org_admin", "super_admin"]);

const prepareSchema = z.object({
  slug: z.string().min(1),
  member_id: uuidSchema,
  title: z
    .string()
    .trim()
    .max(140, "140 caractères maximum")
    .transform((v) => v || null),
  call_date: z.iso.date("Date invalide"),
  consent: z.literal("on", { error: "Confirmez que le client a été informé de l'enregistrement" }),
  mime_type: z.string().min(1),
  size: z.coerce.number().int().positive(),
});

export type PrepareUploadResult =
  | { ok: true; analysisId: string; signedUrl: string; path: string; token: string }
  | { ok: false; state: FormState };

/**
 * Étape 1 de l'envoi d'un appel : contrôles (rôle, Pack IA, consentement, fichier), création de
 * l'analyse, puis un lien d'envoi signé. Le navigateur envoie le fichier directement au
 * stockage privé : il ne transite pas par le serveur de l'application.
 */
export async function prepareCallUpload(formData: FormData): Promise<PrepareUploadResult> {
  await requireUser();
  const parsed = prepareSchema.safeParse({
    slug: formData.get("slug"),
    member_id: formData.get("member_id"),
    title: formData.get("title") ?? "",
    call_date: formData.get("call_date"),
    consent: formData.get("consent"),
    mime_type: formData.get("mime_type"),
    size: formData.get("size"),
  });
  if (!parsed.success) {
    return {
      ok: false,
      state: formError("Vérifiez les champs indiqués.", fieldErrors(parsed.error)),
    };
  }
  const input = parsed.data;
  const extension = audioExtension(input.mime_type);
  if (!extension) {
    return {
      ok: false,
      state: formError("Ce format n'est pas pris en charge.", {
        file: "Formats acceptés : mp3, m4a, wav, webm, ogg, aac",
      }),
    };
  }
  if (input.size > MAX_AUDIO_BYTES) {
    return { ok: false, state: formError("Fichier trop lourd.", { file: "100 Mo au maximum" }) };
  }

  const context = await getOrgContext(input.slug);
  // Le manager envoie l'appel d'un commercial qu'il suit, le commercial envoie les siens.
  const ownCall = input.member_id === context.membershipId;
  if (!ownCall && !COACH_ROLES.has(context.role)) {
    return { ok: false, state: formError("Tu ne peux envoyer que tes propres appels.") };
  }
  if (!transcriptionAvailable() || !callAnalysisAvailable()) {
    return {
      ok: false,
      state: formError("L'analyse d'appels sera bientôt disponible sur votre espace."),
    };
  }
  const access = await loadAiAccess(context.organization.id, "analyse_appel");
  if (!access.allowed) return { ok: false, state: formError(access.message) };

  const supabase = await createClient();
  const { data: analysis, error } = await supabase
    .from("call_analyses")
    .insert({
      organization_id: context.organization.id,
      subject_membership_id: input.member_id,
      author_user_id: context.user.id,
      title: input.title,
      call_date: input.call_date,
      consent_confirmed: true,
    })
    .select("id")
    .single();
  if (error || !analysis) {
    if (error?.code === "42501") {
      return { ok: false, state: formError("Vous ne suivez pas ce commercial.") };
    }
    console.error("[analyse appel] création", error?.message);
    return { ok: false, state: formError(UNEXPECTED_ERROR) };
  }

  // Lien d'envoi signé, créé avec la clé serveur une fois les droits vérifiés ci-dessus.
  const path = `${context.organization.id}/${analysis.id}.${extension}`;
  const db = createServiceClient();
  await ensureCallsBucket();
  const { data: upload, error: uploadError } = await db.storage
    .from(CALLS_BUCKET)
    .createSignedUploadUrl(path);
  if (uploadError || !upload) {
    console.error("[analyse appel] lien d'envoi", uploadError?.message);
    await db.from("call_analyses").delete().eq("id", analysis.id);
    return { ok: false, state: formError(UNEXPECTED_ERROR) };
  }
  await db.from("call_analyses").update({ audio_path: path }).eq("id", analysis.id);

  return {
    ok: true,
    analysisId: analysis.id,
    signedUrl: upload.signedUrl,
    path,
    token: upload.token,
  };
}

/**
 * Étape 2 : le fichier est envoyé, l'analyse démarre. Elle tourne après la réponse,
 * le manager voit « Analyse en cours » et la page se met à jour seule.
 */
export async function startCallAnalysis(analysisId: string): Promise<FormState> {
  const user = await requireUser();
  const id = uuidSchema.safeParse(analysisId);
  if (!id.success) return formError("Demande invalide.");

  const supabase = await createClient();
  const { data: analysis } = await supabase
    .from("call_analyses")
    .select("id, organization_id, status, organizations!inner(slug)")
    .eq("id", id.data)
    .maybeSingle();
  if (!analysis) return formError("Analyse introuvable.");
  if (analysis.status !== "envoi" && analysis.status !== "echec") {
    return formSuccess("Analyse déjà lancée");
  }
  if (analysis.status === "envoi") {
    const access = await loadAiAccess(analysis.organization_id, "analyse_appel");
    if (!access.allowed) return formError(access.message);
  }

  const { error } = await supabase
    .from("call_analyses")
    .update({ status: "en_cours" })
    .eq("id", analysis.id);
  if (error) {
    if (error.code === "42501") return formError("Vous ne suivez pas ce commercial.");
    console.error("[analyse appel] démarrage", error.message);
    return formError(UNEXPECTED_ERROR);
  }
  // Une nouvelle tentative après un échec ne compte pas une deuxième fois.
  if (analysis.status === "envoi")
    await recordAiUsage(analysis.organization_id, "analyse_appel", user.id);
  await audit({
    action: "call_analysis.started",
    actorUserId: user.id,
    organizationId: analysis.organization_id,
    targetType: "call_analysis",
    targetId: analysis.id,
  });

  after(() => processCallAnalysis(analysis.id));
  revalidatePath(`/e/${analysis.organizations.slug}`, "layout");
  return formSuccess("Analyse lancée");
}

const decisionSchema = z.object({
  analysis_id: uuidSchema,
  skill_id: uuidSchema,
  decision: z.enum(["acceptee", "ecartee"]),
  score: z.coerce.number().int().min(0).max(4).optional(),
});

/** Le manager accepte (en corrigeant au besoin) ou écarte une note proposée par l'IA. */
export async function decideProposedScore(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireUser();
  const parsed = decisionSchema.safeParse({
    analysis_id: formData.get("analysis_id"),
    skill_id: formData.get("skill_id"),
    decision: formData.get("decision"),
    score: formData.get("score") ?? undefined,
  });
  if (!parsed.success) return formError("Demande invalide.");
  const { analysis_id, skill_id, decision, score } = parsed.data;
  if (decision === "acceptee" && score === undefined) return formError("Choisissez une note.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("call_analysis_scores")
    .update({ decision, final_score: decision === "acceptee" ? (score ?? null) : null })
    .eq("analysis_id", analysis_id)
    .eq("skill_id", skill_id)
    .select("analysis_id");
  if (error || !data?.length) {
    if (error?.code === "42501") return formError("Ce bilan n'est plus modifiable.");
    if (error) console.error("[analyse appel] note", error.message);
    return formError(UNEXPECTED_ERROR);
  }
  revalidatePath("/e", "layout");
  return formSuccess(decision === "acceptee" ? "Note retenue" : "Note écartée");
}

const repViewSchema = z.object({
  analysis_id: uuidSchema,
  comment: z
    .string()
    .trim()
    .max(2000, "2000 caractères maximum")
    .transform((v) => v || null),
});

/**
 * Le regard du commercial sur son appel, avant le débrief : sa note et un mot sur chaque
 * sous-compétence, et un commentaire général. Le manager le voit à côté de l'avis de l'IA.
 */
export async function saveRepView(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser();
  const parsed = repViewSchema.safeParse({
    analysis_id: formData.get("analysis_id"),
    comment: formData.get("comment") ?? "",
  });
  if (!parsed.success) return formError("Vérifiez les champs.", fieldErrors(parsed.error));
  const { analysis_id, comment } = parsed.data;

  const scores: { skillId: string; score: number | null; comment: string | null }[] = [];
  for (const skillId of formData.getAll("skill_id")) {
    const id = uuidSchema.safeParse(skillId);
    if (!id.success) return formError("Demande invalide.");
    const rawScore = String(formData.get(`score_${id.data}`) ?? "");
    const score = rawScore === "" ? null : Number(rawScore);
    if (score !== null && !(Number.isInteger(score) && score >= 0 && score <= 4)) {
      return formError("Note invalide.");
    }
    const note = String(formData.get(`comment_${id.data}`) ?? "").trim();
    if (note.length > 500) {
      return formError("500 caractères maximum par commentaire.", {
        [`comment_${id.data}`]: "500 caractères maximum",
      });
    }
    scores.push({ skillId: id.data, score, comment: note || null });
  }

  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("call_analyses")
    .update({ rep_comment: comment })
    .eq("id", analysis_id)
    .select("id");
  if (error && error.code !== "42501") {
    console.error("[analyse appel] regard", error.message);
    return formError(UNEXPECTED_ERROR);
  }
  if (error || !updated?.length) return formError("Ton regard ne peut plus être modifié.");
  for (const s of scores) {
    const { error: scoreError } = await supabase
      .from("call_analysis_scores")
      .update({ rep_score: s.score, rep_comment: s.comment })
      .eq("analysis_id", analysis_id)
      .eq("skill_id", s.skillId);
    if (scoreError) {
      console.error("[analyse appel] regard note", scoreError.message);
      return formError(UNEXPECTED_ERROR);
    }
  }
  revalidatePath("/e", "layout");
  return formSuccess("Ton regard est enregistré");
}

/**
 * Validation du bilan par le manager : les notes retenues entrent dans la matrice du commercial
 * (évaluation validée, signée par le manager), le commercial voit son bilan, l'audio est supprimé.
 */
export async function validateCallAnalysis(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser();
  const id = uuidSchema.safeParse(formData.get("analysis_id"));
  if (!id.success) return formError("Demande invalide.");
  // Axe prioritaire choisi au débrief (index dans les axes de travail), ou aucun.
  const priorityRaw = String(formData.get("priority") ?? "");
  const priority = priorityRaw === "" ? null : Number(priorityRaw);
  if (priority !== null && !(Number.isInteger(priority) && priority >= 0 && priority < 5)) {
    return formError("Axe prioritaire invalide.");
  }
  const dueDate = z.iso.date().safeParse(formData.get("due_date"));

  const supabase = await createClient();
  const { data: analysis } = await supabase
    .from("call_analyses")
    .select(
      "id, organization_id, subject_membership_id, call_date, status, audio_path, improvements, organizations!inner(slug)",
    )
    .eq("id", id.data)
    .maybeSingle();
  if (!analysis) return formError("Analyse introuvable.");
  if (analysis.status !== "a_valider") return formError("Ce bilan n'est pas à valider.");
  const context = await getOrgContext(analysis.organizations.slug);

  const { data: scores } = await supabase
    .from("call_analysis_scores")
    .select("skill_id, decision, final_score")
    .eq("analysis_id", analysis.id);
  const retained = (scores ?? []).filter(
    (s): s is typeof s & { final_score: number } =>
      s.decision === "acceptee" && s.final_score !== null,
  );

  // Passage à « validé » avec les droits du manager : la base vérifie qu'il suit ce commercial.
  const { error: statusError } = await supabase
    .from("call_analyses")
    .update({ status: "validee" })
    .eq("id", analysis.id);
  if (statusError) {
    if (statusError.code === "42501") return formError("Vous ne suivez pas ce commercial.");
    console.error("[analyse appel] validation", statusError.message);
    return formError(UNEXPECTED_ERROR);
  }

  const db = createServiceClient();
  if (retained.length > 0) {
    const { data: framework } = await db
      .from("frameworks")
      .select("id")
      .eq("organization_id", analysis.organization_id)
      .eq("active", true)
      .maybeSingle();
    if (framework) {
      const date = new Date(`${analysis.call_date}T12:00:00Z`).toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
      const { data: evaluation, error: evalError } = await db
        .from("evaluations")
        .insert({
          organization_id: analysis.organization_id,
          subject_membership_id: analysis.subject_membership_id,
          author_membership_id: context.membershipId,
          author_user_id: user.id,
          framework_id: framework.id,
          kind: "manager",
          status: "brouillon",
          general_comment: `Notes issues de l'analyse de l'appel du ${date}, validées par le manager.`,
        })
        .select("id")
        .single();
      if (evaluation && !evalError) {
        await db.from("evaluation_scores").insert(
          retained.map((s) => ({
            evaluation_id: evaluation.id,
            organization_id: analysis.organization_id,
            skill_id: s.skill_id,
            score: s.final_score,
          })),
        );
        await db
          .from("evaluations")
          .update({ status: "validee", validated_at: new Date().toISOString() })
          .eq("id", evaluation.id);
        await db
          .from("call_analyses")
          .update({ evaluation_id: evaluation.id })
          .eq("id", analysis.id);
      } else {
        console.error("[analyse appel] évaluation", evalError?.message);
      }
    }
  }

  // L'axe prioritaire devient une action du plan de progrès, créée avec les droits du manager.
  let actionCreated = false;
  const improvements = Array.isArray(analysis.improvements)
    ? (analysis.improvements as { skill_id?: unknown; title?: unknown; advice?: unknown }[])
    : [];
  const axis = priority !== null ? improvements[priority] : undefined;
  if (axis && typeof axis.title === "string") {
    const { data: action, error: actionError } = await supabase
      .from("actions")
      .insert({
        organization_id: analysis.organization_id,
        subject_membership_id: analysis.subject_membership_id,
        skill_id: typeof axis.skill_id === "string" ? axis.skill_id : null,
        title: axis.title.slice(0, 200),
        description: typeof axis.advice === "string" ? axis.advice.slice(0, 2000) : null,
        due_date: dueDate.success ? dueDate.data : null,
        source: "analyse_appel",
      })
      .select("id")
      .single();
    if (action && !actionError) {
      actionCreated = true;
      await supabase.from("call_analyses").update({ action_id: action.id }).eq("id", analysis.id);
    } else {
      console.error("[analyse appel] action", actionError?.message);
    }
  }

  await deleteCallAudio(analysis.id, analysis.audio_path);
  await audit({
    action: "call_analysis.validated",
    actorUserId: user.id,
    organizationId: analysis.organization_id,
    targetType: "call_analysis",
    targetId: analysis.id,
    details: { notes_retenues: retained.length, action: actionCreated },
  });
  revalidatePath(`/e/${analysis.organizations.slug}`, "layout");
  const parts = [
    retained.length > 0
      ? `${retained.length} note${retained.length > 1 ? "s" : ""} dans la matrice`
      : null,
    actionCreated ? "1 action au plan de progrès" : null,
  ].filter(Boolean);
  return formSuccess(parts.length > 0 ? `Débrief validé : ${parts.join(", ")}` : "Débrief validé");
}

/** Supprime une analyse pas encore validée (mauvais fichier, échec) et son fichier audio. */
export async function deleteCallAnalysis(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const id = uuidSchema.safeParse(formData.get("analysis_id"));
  const back = String(formData.get("back") ?? "");
  if (!id.success) return formError("Demande invalide.");

  const supabase = await createClient();
  const { data: analysis } = await supabase
    .from("call_analyses")
    .select("id, organization_id, audio_path, status")
    .eq("id", id.data)
    .maybeSingle();
  if (!analysis) return formError("Analyse introuvable.");
  if (analysis.status === "validee") return formError("Un bilan validé ne se supprime pas.");

  const { data: deleted, error } = await supabase
    .from("call_analyses")
    .delete()
    .eq("id", analysis.id)
    .select("id");
  if (error || !deleted?.length) {
    if (error) console.error("[analyse appel] suppression", error.message);
    return formError("Vous ne pouvez pas supprimer cette analyse.");
  }
  if (analysis.audio_path) {
    const { error: removeError } = await createServiceClient()
      .storage.from(CALLS_BUCKET)
      .remove([analysis.audio_path]);
    if (removeError) console.error("[analyse appel] suppression audio", removeError.message);
  }
  await audit({
    action: "call_analysis.deleted",
    actorUserId: user.id,
    organizationId: analysis.organization_id,
    targetType: "call_analysis",
    targetId: analysis.id,
  });
  revalidatePath("/e", "layout");
  if (back.startsWith("/e/")) redirect(back);
  return formSuccess("Analyse supprimée");
}

/** Relance une analyse en échec (bouton « Réessayer »). */
export async function retryCallAnalysis(_prev: FormState, formData: FormData): Promise<FormState> {
  return startCallAnalysis(String(formData.get("analysis_id") ?? ""));
}
