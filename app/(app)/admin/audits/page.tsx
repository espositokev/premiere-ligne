import { ClipboardList, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { requireSuperAdmin } from "@/lib/auth/current-user";
import { listFieldAudits } from "@/lib/data/field-audits";
import { AUDIT_STATUS_LABELS } from "@/lib/domain/field-audit";

export const metadata: Metadata = { title: "Audits terrain" };

function formatDate(iso: string | null) {
  if (!iso) return null;
  return new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default async function FieldAuditsPage({ searchParams }: PageProps<"/admin/audits">) {
  await requireSuperAdmin();
  const { archives } = await searchParams;
  const showArchived = archives === "1";
  const all = await listFieldAudits();
  const audits = all.filter((a) =>
    showArchived ? a.status === "archive" : a.status !== "archive",
  );
  const archivedCount = all.filter((a) => a.status === "archive").length;

  return (
    <>
      <PageHeader
        title="Audits terrain"
        description="Vos journées d'audit chez les clients : observations, outils, irritants et idées, puis le dossier pour concevoir la solution."
        action={
          <Button asChild>
            <Link href="/admin/audits/nouveau">
              <Plus aria-hidden="true" />
              Nouvel audit
            </Link>
          </Button>
        }
      />
      {audits.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={showArchived ? "Aucun audit archivé" : "Aucun audit pour l'instant"}
          text={
            showArchived
              ? undefined
              : "Créez un audit au début de votre journée chez le client : tout s'enregistre au fur et à mesure."
          }
          action={
            showArchived ? undefined : (
              <Button asChild>
                <Link href="/admin/audits/nouveau">
                  <Plus aria-hidden="true" />
                  Nouvel audit
                </Link>
              </Button>
            )
          }
        />
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-(--radius-card) border border-line bg-surface">
          {audits.map((a) => (
            <li key={a.id}>
              <Link
                href={`/admin/audits/${a.id}`}
                className="flex min-h-16 items-center justify-between gap-4 px-4 py-3 transition-colors duration-100 hover:bg-bone active:bg-bone"
              >
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="truncate font-semibold">{a.clientName}</span>
                  <span className="truncate text-sm text-muted">
                    {[formatDate(a.auditDate), a.flowStudied].filter(Boolean).join(" · ") ||
                      "Date et flux à préciser"}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <Badge tone={a.status === "en_cours" ? "accent" : "muted"}>
                    {AUDIT_STATUS_LABELS[a.status]}
                  </Badge>
                  <span className="text-xs text-muted tabular-nums">
                    {a.stepCount} étape{a.stepCount > 1 ? "s" : ""} · {a.painPointCount} irritant
                    {a.painPointCount > 1 ? "s" : ""}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {archivedCount > 0 || showArchived ? (
        <p className="mt-4 text-sm">
          <Link
            href={showArchived ? "/admin/audits" : "/admin/audits?archives=1"}
            className="font-semibold text-forest-light hover:underline"
          >
            {showArchived ? "Retour aux audits" : `Voir les audits archivés (${archivedCount})`}
          </Link>
        </p>
      ) : null}
    </>
  );
}
