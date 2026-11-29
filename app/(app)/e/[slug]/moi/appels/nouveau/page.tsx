import { Mic } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { CallUploadForm } from "@/components/calls/call-upload-form";
import { Card, CardTitle } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { callAnalysisAvailable } from "@/lib/ai/call-analyzer";
import { transcriptionAvailable } from "@/lib/ai/transcription";
import { getOrgContext } from "@/lib/auth/org-context";
import { now } from "@/lib/clock";
import { loadAiAccess } from "@/lib/data/ai-usage";
import { todayInZone } from "@/lib/domain/coaching";
import { AUDIO_RETENTION_DAYS } from "@/lib/domain/call-analysis";

export const metadata: Metadata = { title: "Envoyer un appel" };
// L'analyse se lance depuis cette page et tourne après la réponse : jusqu'à 5 minutes.
export const maxDuration = 300;

/** Le commercial envoie un de ses appels : le bilan sert de base au débrief avec son manager. */
export default async function MyNewCallPage({ params }: PageProps<"/e/[slug]/moi/appels/nouveau">) {
  const { slug } = await params;
  const context = await getOrgContext(slug);
  if (context.role !== "sales_rep" || !context.membershipId) redirect(`/e/${slug}`);
  const access = await loadAiAccess(context.organization.id, "analyse_appel");
  const available = transcriptionAvailable() && callAnalysisAvailable();
  const back = `/e/${slug}/moi?vue=appels`;

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href={back} className="font-semibold text-forest-light hover:text-forest-deep">
          ← Mes appels
        </Link>
      </p>
      <PageHeader
        title="Envoyer un appel"
        description="Un de tes appels ou rendez-vous, analysé selon la matrice, à débriefer avec ton manager"
      />
      {!available ? (
        <EmptyState
          icon={Mic}
          title="Bientôt disponible"
          text="L'analyse d'appels sera bientôt disponible sur ton espace."
        />
      ) : !access.allowed ? (
        <EmptyState icon={Mic} title="Analyse d'appels" text={access.message} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
          <Card>
            <CallUploadForm
              slug={slug}
              memberId={context.membershipId}
              repFirstName={null}
              today={todayInZone(now())}
            />
          </Card>
          <aside className="flex flex-col gap-4">
            <Card>
              <CardTitle>Comment ça marche</CardTitle>
              <ol className="mt-3 flex list-decimal flex-col gap-2 pl-5 text-sm">
                <li>L&apos;appel est transcrit, puis analysé selon la matrice (1 à 2 minutes).</li>
                <li>Tu reçois 3 points forts, 3 axes de travail et des notes proposées.</li>
                <li>Tu donnes ton regard sur chaque note. Ton manager est prévenu.</li>
                <li>Vous en parlez ensemble, puis ton manager valide le débrief.</li>
              </ol>
            </Card>
            <Card>
              <p className="text-sm text-muted">
                Le fichier audio est supprimé dès la validation, et au plus tard après{" "}
                {AUDIO_RETENTION_DAYS} jours. L&apos;IA juge uniquement les compétences, jamais le
                ton ni l&apos;humeur. Les notes ne comptent qu&apos;une fois décidées avec ton
                manager.
              </p>
            </Card>
          </aside>
        </div>
      )}
    </>
  );
}
