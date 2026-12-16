import { Timer } from "lucide-react";
import Link from "next/link";

import { deleteAuditItem } from "@/app/actions/field-audits";
import { ACTIVITY_COLOR } from "@/components/audits/sample-colors";
import { ToggleForm } from "@/components/org/toggle-form";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import type { FieldAuditDetail } from "@/lib/data/field-audits";
import { formatPercent, SAMPLE_ACTIVITIES, sampleBreakdown } from "@/lib/domain/field-audit";
import { cn } from "@/lib/utils";

/** Relevés de journée : la répartition du temps d'une personne, relevé après relevé. */
export function SamplesTab({
  detail,
  flow,
}: {
  detail: FieldAuditDetail;
  flow: FieldAuditDetail["flows"][number];
}) {
  const samples = detail.samples.filter((x) => x.flow_id === flow.id);
  const breakdown = sampleBreakdown(samples);
  const recent = [...samples].reverse().slice(0, 30);
  const labels = new Map<string, string>(SAMPLE_ACTIVITIES.map((a) => [a.key, a.label]));

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex max-w-xl flex-col gap-1">
            <CardTitle>Relevés de journée</CardTitle>
            <p className="text-sm text-muted">
              Pour une journée entière (prospection, administratif) : à intervalle régulier, notez
              d&apos;un toucher ce que fait la personne à ce moment-là. À la fin, vous avez la
              répartition de sa journée.
            </p>
          </div>
          <Button asChild>
            <Link href={`/admin/audits/${detail.id}/flux/${flow.id}/releves`}>
              <Timer aria-hidden="true" />
              Lancer les relevés
            </Link>
          </Button>
        </div>
      </Card>

      {breakdown.total > 0 ? (
        <Card className="flex flex-col gap-3">
          <CardTitle>
            Sa journée, après {breakdown.total} relevé{breakdown.total > 1 ? "s" : ""}
          </CardTitle>
          <div aria-hidden="true" className="flex h-3.5 gap-0.5 overflow-hidden rounded-full">
            {breakdown.items.map((item) => (
              <span
                key={item.key}
                className={ACTIVITY_COLOR[item.key]}
                style={{ flexGrow: item.count }}
              />
            ))}
          </div>
          <ul className="flex flex-col gap-1.5 text-sm">
            {breakdown.items.map((item) => (
              <li key={item.key} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={cn("size-2.5 rounded-sm", ACTIVITY_COLOR[item.key])}
                  />
                  {item.label}
                </span>
                <span className="font-semibold tabular-nums">
                  {formatPercent(item.share)}{" "}
                  <span className="font-normal text-muted">({item.count})</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {recent.length > 0 ? (
        <Card className="flex flex-col gap-2">
          <CardTitle>Derniers relevés</CardTitle>
          <ul className="flex flex-col divide-y divide-line">
            {recent.map((sample) => (
              <li key={sample.id} className="flex items-center gap-3 py-2 text-sm">
                <span className="w-12 shrink-0 text-muted tabular-nums">
                  {new Date(sample.sampled_at).toLocaleTimeString("fr-FR", {
                    hour: "2-digit",
                    minute: "2-digit",
                    timeZone: "Europe/Paris",
                  })}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="font-semibold">
                    {labels.get(sample.activity) ?? sample.activity}
                  </span>
                  {sample.note ? <span className="text-muted"> · {sample.note}</span> : null}
                </span>
                <ToggleForm
                  action={deleteAuditItem}
                  fields={{ id: sample.id, table: "field_audit_samples" }}
                  label="Retirer"
                  confirmLabel="Confirmer"
                  variant="ghost"
                />
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}
