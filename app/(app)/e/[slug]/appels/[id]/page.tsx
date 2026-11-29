import { AlertTriangle, Loader2, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  deleteCallAnalysis,
  retryCallAnalysis,
  validateCallAnalysis,
} from "@/app/actions/call-analyses";
import { AnalysisRefresher } from "@/components/calls/analysis-refresher";
import { ScoreDecision } from "@/components/calls/score-decision";
import { ToggleForm } from "@/components/org/toggle-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page";
import { ScoreBadge } from "@/components/ui/score-badge";
import { getOrgContext } from "@/lib/auth/org-context";
import { now } from "@/lib/clock";
import { getCallAnalysis } from "@/lib/data/call-analyses";
import { CALL_STATUS_LABELS, formatDuration } from "@/lib/domain/call-analysis";

export const metadata: Metadata = { title: "Analyse d'appel" };
export const maxDuration = 300;

const COACH_ROLES = new Set(["manager", "org_admin", "super_admin"]);

function formatDay(date: string) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default async function CallAnalysisPage({ params }: PageProps<"/e/[slug]/appels/[id]">) {
  const { slug, id } = await params;
  const context = await getOrgContext(slug);
  const analysis = await getCallAnalysis(id);
  if (!analysis || analysis.organizationId !== context.organization.id) notFound();

  const coach = COACH_ROLES.has(context.role);
  const toDecide = coach && analysis.status === "a_valider";
  const back = coach
    ? `/e/${slug}/equipe/${analysis.subjectMembershipId}?vue=appels`
    : `/e/${slug}/moi`;
  const stuck =
    analysis.status === "en_cours" &&
    now().getTime() - new Date(analysis.createdAt).getTime() > 15 * 60 * 1000;
  const duration = formatDuration(analysis.durationSeconds);
  const retained = analysis.scores.filter((s) => s.decision === "acceptee");
  const undecided = analysis.scores.filter((s) => s.decision === "proposee").length;
  const showReport = analysis.status === "a_valider" || analysis.status === "validee";
  const deleteForm =
    coach && analysis.status !== "validee" ? (
      <ToggleForm
        action={deleteCallAnalysis}
        fields={{ analysis_id: analysis.id, back }}
        label="Supprimer cette analyse"
        confirmLabel="Oui, supprimer"
        variant="danger"
      />
    ) : null;

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href={back} className="font-semibold text-forest-light hover:text-forest-deep">
          ← {coach ? analysis.repName : "Ma progression"}
        </Link>
      </p>
      <PageHeader
        title={analysis.title ?? "Analyse d'appel"}
        description={[coach ? analysis.repName : null, formatDay(analysis.callDate), duration]
          .filter(Boolean)
          .join(" · ")}
        action={
          <Badge tone={analysis.status === "validee" ? "success" : "neutral"}>
            {CALL_STATUS_LABELS[analysis.status]}
          </Badge>
        }
      />

      {analysis.status === "en_cours" && !stuck ? (
        <Card className="flex items-start gap-4">
          <AnalysisRefresher />
          <Loader2
            aria-hidden="true"
            className="mt-0.5 size-6 shrink-0 animate-spin text-forest-light motion-reduce:animate-none"
          />
          <div>
            <p className="font-semibold">Analyse en cours</p>
            <p className="text-sm text-muted">
              Transcription de l&apos;appel, puis analyse selon la matrice. Comptez 1 à 2 minutes :
              cette page se met à jour toute seule.
            </p>
          </div>
        </Card>
      ) : null}

      {analysis.status === "echec" || stuck || analysis.status === "envoi" ? (
        <Card className="flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <AlertTriangle aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-danger" />
            <div>
              <p className="font-semibold">
                {analysis.status === "envoi"
                  ? "Le fichier n'a pas été envoyé jusqu'au bout"
                  : "L'analyse n'a pas abouti"}
              </p>
              <p className="text-sm text-muted">
                {analysis.status === "envoi"
                  ? "Supprimez cette analyse et envoyez à nouveau le fichier."
                  : (analysis.error ?? "Elle semble bloquée. Réessayez ou supprimez-la.")}
              </p>
            </div>
          </div>
          {coach ? (
            <div className="flex flex-wrap gap-3">
              {analysis.status !== "envoi" && !analysis.audioDeleted ? (
                <ToggleForm
                  action={retryCallAnalysis}
                  fields={{ analysis_id: analysis.id }}
                  label="Réessayer"
                />
              ) : null}
              {deleteForm}
            </div>
          ) : null}
        </Card>
      ) : null}

      {showReport ? (
        <div className="flex flex-col gap-6">
          {analysis.summary ? (
            <Card>
              <CardTitle>L&apos;appel en bref</CardTitle>
              <p className="mt-2">{analysis.summary}</p>
            </Card>
          ) : null}

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardTitle>Points forts</CardTitle>
              <ol className="mt-3 flex flex-col gap-4">
                {analysis.strengths.map((s, index) => (
                  <li key={`${s.skill_id}-${index}`}>
                    <p className="text-xs text-muted">{s.skillName}</p>
                    <p className="font-semibold">{s.title}</p>
                    <p className="mt-1 border-l-2 border-success pl-3 text-sm text-muted">
                      {s.evidence}
                    </p>
                  </li>
                ))}
              </ol>
            </Card>
            <Card>
              <CardTitle>Axes de travail</CardTitle>
              <ol className="mt-3 flex flex-col gap-5">
                {analysis.improvements.map((s, index) => (
                  <li key={`${s.skill_id}-${index}`} className="flex flex-col gap-1">
                    <p className="text-xs text-muted">{s.skillName}</p>
                    <p className="font-semibold">{s.title}</p>
                    <p className="text-sm text-muted">{s.why}</p>
                    <p className="text-sm">
                      <span className="font-semibold">Au prochain client : </span>
                      {s.advice}
                    </p>
                    {coach ? (
                      <Button asChild variant="outline" size="sm" className="mt-2 self-start">
                        <Link
                          href={`/e/${slug}/dojos/nouveau?competence=${s.skill_id}&sujet=${encodeURIComponent(s.title)}`}
                        >
                          <Sparkles aria-hidden="true" /> Créer un Dojo sur cet axe
                        </Link>
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ol>
            </Card>
          </div>

          {toDecide ? (
            <Card>
              <CardTitle>Notes proposées</CardTitle>
              <p className="mt-1 mb-4 text-sm text-muted">
                Proposées par l&apos;IA à partir de cet appel. Retenez, corrigez ou écartez chaque
                note : seules les notes retenues entreront dans la matrice de{" "}
                {analysis.repName.split(" ")[0]}.
              </p>
              {analysis.scores.length ? (
                <ul className="divide-y divide-line">
                  {analysis.scores.map((score) => (
                    <ScoreDecision key={score.skillId} analysisId={analysis.id} score={score} />
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">Aucune note proposée pour cet appel.</p>
              )}
              <div className="mt-6 flex flex-col gap-2 border-t border-line pt-4">
                <p className="text-sm text-muted">
                  {retained.length} note{retained.length > 1 ? "s" : ""} retenue
                  {retained.length > 1 ? "s" : ""}
                  {undecided ? ` · ${undecided} sans décision (elles ne seront pas ajoutées)` : ""}.
                  Une fois validé, le bilan est visible par {analysis.repName.split(" ")[0]} et le
                  fichier audio est supprimé.
                </p>
                <ToggleForm
                  action={validateCallAnalysis}
                  fields={{ analysis_id: analysis.id }}
                  label="Valider le bilan"
                  confirmLabel="Oui, valider"
                  variant="secondary"
                />
              </div>
            </Card>
          ) : null}

          {analysis.status === "validee" && retained.length ? (
            <Card>
              <CardTitle>Notes validées</CardTitle>
              <ul className="mt-3 divide-y divide-line">
                {retained.map((s) => (
                  <li key={s.skillId} className="flex items-center justify-between gap-3 py-2">
                    <span>
                      <span className="block text-xs text-muted">{s.competencyName}</span>
                      {s.skillName}
                    </span>
                    <ScoreBadge score={s.finalScore} />
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          {coach && analysis.transcript ? (
            <Card>
              <details>
                <summary className="cursor-pointer font-semibold">Texte de l&apos;appel</summary>
                <p className="mt-3 text-sm whitespace-pre-line text-muted">{analysis.transcript}</p>
              </details>
            </Card>
          ) : null}

          <p className="text-sm text-muted">
            Bilan proposé par l&apos;IA à partir de l&apos;appel, relu par le manager. Seules les
            notes validées par le manager comptent dans la matrice.
            {analysis.audioDeleted ? " Le fichier audio a été supprimé." : ""}
          </p>
          {deleteForm}
        </div>
      ) : null}
    </>
  );
}
