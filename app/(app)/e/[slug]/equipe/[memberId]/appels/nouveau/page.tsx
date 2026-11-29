import { Mic } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CallUploadForm } from "@/components/calls/call-upload-form";
import { Card, CardTitle } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { callAnalysisAvailable } from "@/lib/ai/call-analyzer";
import { transcriptionAvailable } from "@/lib/ai/transcription";
import { requireCoach } from "@/lib/auth/require-org";
import { now } from "@/lib/clock";
import { loadAiAccess } from "@/lib/data/ai-usage";
import { canManageMember, loadMemberProfile } from "@/lib/data/evaluations";
import { todayInZone } from "@/lib/domain/coaching";
import { AUDIO_RETENTION_DAYS } from "@/lib/domain/call-analysis";

export const metadata: Metadata = { title: "Analyser un appel" };
// L'analyse se lance depuis cette page et tourne après la réponse : jusqu'à 5 minutes.
export const maxDuration = 300;

export default async function NewCallAnalysisPage({
  params,
}: PageProps<"/e/[slug]/equipe/[memberId]/appels/nouveau">) {
  const { slug, memberId } = await params;
  const context = await requireCoach(slug);
  const member = await loadMemberProfile(context.organization.id, memberId);
  if (!member || member.role !== "sales_rep" || !(await canManageMember(memberId))) notFound();
  const access = await loadAiAccess(context.organization.id, "analyse_appel");
  const available = transcriptionAvailable() && callAnalysisAvailable();
  const back = `/e/${slug}/equipe/${memberId}?vue=appels`;

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href={back} className="font-semibold text-forest-light hover:text-forest-deep">
          ← {member.firstName} {member.lastName}
        </Link>
      </p>
      <PageHeader
        title="Analyser un appel"
        description={`Un appel ou un rendez-vous de ${member.firstName}, analysé selon la matrice de l'entreprise`}
      />
      {!available ? (
        <EmptyState
          icon={Mic}
          title="Bientôt disponible"
          text="L'analyse d'appels sera bientôt disponible sur votre espace."
        />
      ) : !access.allowed ? (
        <EmptyState icon={Mic} title="Analyse d'appels" text={access.message} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
          <Card>
            <CallUploadForm
              slug={slug}
              memberId={memberId}
              repFirstName={member.firstName}
              today={todayInZone(now())}
            />
          </Card>
          <aside className="flex flex-col gap-4">
            <Card>
              <CardTitle>Comment ça marche</CardTitle>
              <ol className="mt-3 flex list-decimal flex-col gap-2 pl-5 text-sm">
                <li>
                  L&apos;appel est transcrit, puis analysé selon votre matrice (1 à 2 minutes).
                </li>
                <li>Vous recevez 3 points forts, 3 axes de travail et des notes proposées.</li>
                <li>
                  {member.firstName} voit le bilan tout de suite et donne son regard sur chaque
                  note.
                </li>
                <li>
                  Au débrief, vous décidez des notes et de l&apos;axe prioritaire, puis vous
                  validez.
                </li>
              </ol>
            </Card>
            <Card>
              <p className="text-sm">
                <span className="font-semibold tabular-nums">Encore {access.remaining}</span>{" "}
                analyse
                {access.remaining > 1 ? "s" : ""} ce mois-ci.
              </p>
              <p className="mt-2 text-sm text-muted">
                Le fichier audio est supprimé dès la validation du bilan, et au plus tard après{" "}
                {AUDIO_RETENTION_DAYS} jours. L&apos;IA juge uniquement les compétences, jamais le
                ton ni l&apos;humeur.
              </p>
            </Card>
          </aside>
        </div>
      )}
    </>
  );
}
