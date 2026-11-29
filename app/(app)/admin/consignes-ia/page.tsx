import type { Metadata } from "next";

import { restoreDojoInstructions } from "@/app/actions/ai-instructions";
import { InstructionsForm } from "@/components/ai/instructions-form";
import { ToggleForm } from "@/components/org/toggle-form";
import { Card, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page";
import { DEFAULT_DOJO_INSTRUCTIONS, DOJO_METHOD } from "@/lib/ai/dojo-generator";
import { requireSuperAdmin } from "@/lib/auth/current-user";
import { listDojoInstructionVersions, listLibraryDojoTitles } from "@/lib/data/ai-instructions";

export const metadata: Metadata = { title: "Consignes IA" };

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("fr-FR", {
    timeZone: "Europe/Paris",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function AiInstructionsPage() {
  await requireSuperAdmin();
  const [versions, library] = await Promise.all([
    listDojoInstructionVersions(),
    listLibraryDojoTitles(),
  ]);
  const current = versions[0];
  const defaultExampleTitle =
    (DEFAULT_DOJO_INSTRUCTIONS.example as { title?: string }).title ?? "Dojo de référence";

  return (
    <>
      <PageHeader
        title="Consignes IA"
        description="Ce que suit l'IA quand un manager génère un Dojo. Chaque enregistrement crée une version : la plus récente s'applique aux prochains Dojos, ceux déjà créés ne changent pas."
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <Card>
          <InstructionsForm
            method={current?.method ?? DOJO_METHOD}
            exampleId={current?.exampleLibraryDojoId ?? ""}
            library={library}
            defaultExampleTitle={defaultExampleTitle}
          />
        </Card>
        <aside className="flex flex-col gap-4">
          <Card>
            <CardTitle>Historique</CardTitle>
            {versions.length === 0 ? (
              <p className="mt-2 text-sm text-muted">
                Les consignes d&apos;origine s&apos;appliquent. Vos versions apparaîtront ici.
              </p>
            ) : (
              <ol className="mt-3 flex flex-col divide-y divide-line">
                {versions.map((version, index) => (
                  <li key={version.id} className="flex flex-col gap-1 py-3 first:pt-0">
                    <p className="text-sm font-semibold">
                      {formatDateTime(version.createdAt)}
                      {index === 0 ? (
                        <span className="ml-2 rounded-full bg-fluo px-2 py-0.5 text-xs text-forest-deep">
                          En vigueur
                        </span>
                      ) : null}
                    </p>
                    {version.note ? <p className="text-sm">{version.note}</p> : null}
                    <p className="text-xs text-muted">
                      {version.authorName ?? "Auteur supprimé"} · modèle :{" "}
                      {version.exampleTitle ?? defaultExampleTitle}
                    </p>
                    {index > 0 ? (
                      <ToggleForm
                        action={restoreDojoInstructions}
                        fields={{ id: version.id }}
                        label="Revenir à cette version"
                        variant="ghost"
                      />
                    ) : null}
                  </li>
                ))}
              </ol>
            )}
          </Card>
          {versions.length > 0 ? (
            <Card>
              <CardTitle>Consignes d&apos;origine</CardTitle>
              <p className="mt-2 mb-3 text-sm text-muted">
                La méthode Première Ligne telle qu&apos;écrite au lancement de l&apos;application.
              </p>
              <ToggleForm
                action={restoreDojoInstructions}
                fields={{ id: "origine" }}
                label="Rétablir les consignes d'origine"
                confirmLabel="Oui, rétablir"
              />
            </Card>
          ) : null}
        </aside>
      </div>
    </>
  );
}
