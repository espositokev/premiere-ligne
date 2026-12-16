import { AlertTriangle, Radio } from "lucide-react";

import { openStageZoom, setStageBottleneck } from "@/app/actions/field-audits";
import { AddStageForm } from "@/components/audits/add-forms";
import { AutosaveField, AutosaveSelect } from "@/components/audits/autosave";
import { MoveButton } from "@/components/audits/move-button";
import { ToggleForm } from "@/components/org/toggle-form";
import { deleteAuditItem } from "@/app/actions/field-audits";
import { Card, CardTitle } from "@/components/ui/card";
import type { FieldAuditDetail } from "@/lib/data/field-audits";
import {
  formatNumber,
  formatPercent,
  funnelSummary,
  STAGE_SOURCES,
  VOLUME_PERIOD_LABELS,
} from "@/lib/domain/field-audit";
import { cn } from "@/lib/utils";

const SOURCE_DOT: Record<string, string> = {
  observe: "bg-forest",
  entretien: "bg-warning",
  donnees: "bg-level-expert",
};

/**
 * Vue parcours : les grandes étapes d'un flux sur la durée (volumes, pertes, délais), l'étape qui
 * bloque, et ce que l'audit a trouvé pour chacun des trois leviers.
 */
export function FunnelTab({
  detail,
  flow,
}: {
  detail: FieldAuditDetail;
  flow: FieldAuditDetail["flows"][number];
}) {
  const funnel = funnelSummary(detail.stages.filter((st) => st.flow_id === flow.id));
  const period = VOLUME_PERIOD_LABELS[flow.volume_period];
  // Observations en direct rattachées à une étape (« zoom terrain ») : nombre d'étapes notées.
  const zoomCount = new Map<string, number>();
  for (const f of detail.flows) {
    if (f.stage_id) {
      zoomCount.set(f.stage_id, detail.steps.filter((s) => s.flow_id === f.id).length);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <CardTitle>Le parcours, sur la durée</CardTitle>
          <p className="text-sm text-muted">
            Pour un flux qui dure des jours : les grandes étapes, combien passent, combien se
            perdent et combien de temps ça prend. Les chiffres viennent de l&apos;observation, des
            entretiens ou des données du client.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Stat
            value={funnel.entry === null ? "—" : formatNumber(funnel.entry)}
            label={`entrées ${period}`}
          />
          <Stat
            value={funnel.conversion === null ? "—" : formatPercent(funnel.conversion)}
            label="vont au bout"
          />
          <Stat
            value={funnel.totalDelay === null ? "—" : `${formatNumber(funnel.totalDelay)} j`}
            label="du début à la fin"
          />
        </div>
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
          <div className="w-44">
            <AutosaveSelect
              table="field_audit_flows"
              id={flow.id}
              field="volume_period"
              label="Volumes comptés"
              defaultValue={flow.volume_period}
              options={[
                { value: "jour", label: "Par jour" },
                { value: "semaine", label: "Par semaine" },
                { value: "mois", label: "Par mois" },
              ]}
            />
          </div>
          <p className="flex flex-wrap gap-3 pb-2.5 text-xs text-muted">
            {STAGE_SOURCES.map((x) => (
              <span key={x.key} className="flex items-center gap-1.5">
                <span aria-hidden="true" className={cn("size-2 rounded-full", SOURCE_DOT[x.key])} />
                {x.label}
              </span>
            ))}
          </p>
        </div>
      </Card>

      {funnel.stages.length === 0 ? (
        <Card className="text-sm text-muted">
          Ajoutez les grandes étapes du flux, de l&apos;entrée (une demande, un lead, une commande)
          jusqu&apos;à la sortie. Vous mettrez les chiffres ensuite, au fil des entretiens.
        </Card>
      ) : (
        <ol className="flex flex-col">
          {funnel.stages.map((st, index) => {
            const isBottleneck = st.id === funnel.bottleneckId;
            const isLast = index === funnel.stages.length - 1;
            const zooms = zoomCount.get(st.id) ?? 0;
            return (
              <li key={st.id} className="flex flex-col">
                <details
                  className={cn(
                    "group rounded-(--radius-card) bg-surface",
                    isLast ? "border-2 border-forest" : "border border-line",
                  )}
                >
                  <summary className="flex cursor-pointer list-none flex-col gap-2 px-4 py-3 [&::-webkit-details-marker]:hidden">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate font-semibold">
                        {index + 1} · {st.name}
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5 font-display font-bold tabular-nums">
                        {st.volume === null ? (
                          <span className="font-sans text-sm font-normal text-muted">volume ?</span>
                        ) : (
                          formatNumber(st.volume)
                        )}
                        {st.source ? (
                          <span
                            aria-hidden="true"
                            className={cn("size-2 rounded-full", SOURCE_DOT[st.source])}
                          />
                        ) : null}
                      </span>
                    </span>
                    <span aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-bone">
                      <span
                        className={cn(
                          "block h-full rounded-full",
                          isLast ? "bg-fluo" : "bg-forest",
                        )}
                        style={{ width: `${Math.max(st.volume === null ? 0 : 2, st.widthPct)}%` }}
                      />
                    </span>
                  </summary>
                  <div className="flex flex-col gap-4 border-t border-line px-4 py-4">
                    <AutosaveField
                      table="field_audit_stages"
                      id={st.id}
                      field="name"
                      label="Étape"
                      defaultValue={st.name}
                    />
                    <div className="grid gap-4 sm:grid-cols-3">
                      <AutosaveField
                        table="field_audit_stages"
                        id={st.id}
                        field="volume"
                        label="Volume"
                        defaultValue={st.volume === null ? null : String(st.volume)}
                        inputMode="decimal"
                        suffix={period}
                      />
                      {!isLast ? (
                        <AutosaveField
                          table="field_audit_stages"
                          id={st.id}
                          field="lost"
                          label="Perdus avant la suivante"
                          defaultValue={st.lost === null ? null : String(st.lost)}
                          inputMode="decimal"
                          hint="Vide : calculé avec le volume de l'étape suivante."
                        />
                      ) : null}
                      {!isLast ? (
                        <AutosaveField
                          table="field_audit_stages"
                          id={st.id}
                          field="delay_days"
                          label="Délai jusqu'à la suivante"
                          defaultValue={st.delay_days === null ? null : String(st.delay_days)}
                          inputMode="decimal"
                          suffix="jours"
                        />
                      ) : null}
                    </div>
                    <AutosaveSelect
                      table="field_audit_stages"
                      id={st.id}
                      field="source"
                      label="D'où viennent ces chiffres"
                      defaultValue={st.source ?? ""}
                      options={[
                        { value: "", label: "Non précisé" },
                        ...STAGE_SOURCES.map((x) => ({ value: x.key, label: x.label })),
                      ]}
                    />
                    <AutosaveField
                      table="field_audit_stages"
                      id={st.id}
                      field="notes"
                      label="Ce qui se passe à cette étape"
                      defaultValue={st.notes ?? null}
                      multiline
                      placeholder="Ex. les clients envoient leurs documents par mail, souvent incomplets"
                    />
                    <div className="flex flex-wrap items-start gap-2 border-t border-line pt-3">
                      <ToggleForm
                        action={setStageBottleneck}
                        fields={{ id: st.id, on: st.is_bottleneck ? "0" : "1" }}
                        label={
                          st.is_bottleneck ? "Ce n'est plus le blocage" : "C'est ici que ça bloque"
                        }
                        variant={st.is_bottleneck ? "ghost" : "secondary"}
                      />
                      {index > 0 ? (
                        <MoveButton id={st.id} direction="up" table="field_audit_stages" />
                      ) : null}
                      {!isLast ? (
                        <MoveButton id={st.id} direction="down" table="field_audit_stages" />
                      ) : null}
                      <div className="ml-auto">
                        <ToggleForm
                          action={deleteAuditItem}
                          fields={{ id: st.id, table: "field_audit_stages" }}
                          label="Supprimer"
                          confirmLabel="Confirmer la suppression"
                          variant="ghost"
                        />
                      </div>
                    </div>
                  </div>
                </details>

                {!isLast ? (
                  isBottleneck ? (
                    <div className="my-2 flex flex-col gap-2 rounded-(--radius-card) border border-danger/30 bg-danger/8 px-4 py-3">
                      <p className="flex items-center justify-between gap-3 text-sm font-semibold text-forest-deep">
                        <span className="flex items-center gap-1.5">
                          <AlertTriangle aria-hidden="true" className="size-4 text-danger" />
                          Ça bloque ici
                        </span>
                        <Gap lost={st.lostToNext} rate={st.lossRate} delay={st.delay_days} />
                      </p>
                      {st.notes ? <p className="text-sm text-forest-deep">{st.notes}</p> : null}
                      <ZoomLink stageId={st.id} count={zooms} />
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 py-1.5 pl-5 text-xs text-muted">
                      <span aria-hidden="true" className="h-5 w-0.5 bg-line" />
                      <Gap lost={st.lostToNext} rate={st.lossRate} delay={st.delay_days} />
                      <span className="ml-auto">
                        <ZoomLink stageId={st.id} count={zooms} compact />
                      </span>
                    </div>
                  )
                ) : null}
              </li>
            );
          })}
        </ol>
      )}

      <Card>
        <AddStageForm flowId={flow.id} />
      </Card>
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-(--radius-control) bg-bone px-3 py-2.5">
      <p className="font-display text-xl font-bold tabular-nums">{value}</p>
      <p className="text-xs text-muted">{label}</p>
    </div>
  );
}

function Gap({
  lost,
  rate,
  delay,
}: {
  lost: number | null;
  rate: number | null;
  delay: number | null;
}) {
  const parts = [
    lost === null
      ? null
      : `−${formatNumber(lost)} perdus${rate === null ? "" : ` (${formatPercent(rate)})`}`,
    delay === null ? null : `${formatNumber(delay)} j`,
  ].filter(Boolean);
  return (
    <span className="tabular-nums">
      {parts.length > 0 ? parts.join(" · ") : "pertes et délai ?"}
    </span>
  );
}

function ZoomLink({
  stageId,
  count,
  compact = false,
}: {
  stageId: string;
  count: number;
  compact?: boolean;
}) {
  return (
    <form action={openStageZoom} className={compact ? undefined : "self-start"}>
      <input type="hidden" name="stage_id" value={stageId} />
      <button
        type="submit"
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full font-semibold text-forest-deep",
          compact ? "min-h-9 px-2 text-xs hover:bg-forest/5" : "min-h-10 bg-surface px-3 text-sm",
        )}
      >
        <Radio aria-hidden="true" className="size-3.5" />
        Zoom terrain
        {count > 0 ? ` · ${count} étape${count > 1 ? "s" : ""} notée${count > 1 ? "s" : ""}` : ""}
      </button>
    </form>
  );
}
