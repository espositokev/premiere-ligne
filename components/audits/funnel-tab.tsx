import { AlertTriangle, Radio } from "lucide-react";
import Link from "next/link";

import { setStageBottleneck } from "@/app/actions/field-audits";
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
  LEVERS,
  rankPainPoints,
  sampleBreakdown,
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
export function FunnelTab({ detail }: { detail: FieldAuditDetail }) {
  const funnel = funnelSummary(detail.stages);
  const period = VOLUME_PERIOD_LABELS[detail.volume_period];
  const zoomCount = new Map<string, number>();
  for (const step of detail.steps) {
    if (step.stage_id) zoomCount.set(step.stage_id, (zoomCount.get(step.stage_id) ?? 0) + 1);
  }
  const ranked = rankPainPoints(detail.painPoints);
  const breakdown = sampleBreakdown(detail.samples);
  const wasted = breakdown.items
    .filter((i) => i.key !== "appel_utile" && i.key !== "pause")
    .reduce((sum, i) => sum + i.share, 0);
  const biggestLoss = [...funnel.stages]
    .filter((st) => (st.lostToNext ?? 0) > 0)
    .sort((a, b) => (b.lostToNext ?? 0) - (a.lostToNext ?? 0))[0];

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
              table="field_audits"
              id={detail.id}
              field="volume_period"
              label="Volumes comptés"
              defaultValue={detail.volume_period}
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
            const zoomHref = `/admin/audits/${detail.id}/terrain?etape=${st.id}`;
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
                      <ZoomLink href={zoomHref} count={zooms} />
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 py-1.5 pl-5 text-xs text-muted">
                      <span aria-hidden="true" className="h-5 w-0.5 bg-line" />
                      <Gap lost={st.lostToNext} rate={st.lossRate} delay={st.delay_days} />
                      <span className="ml-auto">
                        <ZoomLink href={zoomHref} count={zooms} compact />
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
        <AddStageForm auditId={detail.id} />
      </Card>

      <Card className="flex flex-col gap-3">
        <CardTitle>Les 3 leviers</CardTitle>
        <ul className="flex flex-col divide-y divide-line">
          {LEVERS.map((lever) => {
            const points = ranked.filter((p) => p.lever === lever.key);
            let fact: string | null = null;
            if (lever.key === "transformation" && biggestLoss) {
              fact = `Le plus de pertes : « ${biggestLoss.name} », ${formatNumber(biggestLoss.lostToNext ?? 0)} ${period}`;
            }
            if (lever.key === "temps" && breakdown.total > 0) {
              fact = `${formatPercent(wasted)} de la journée relevée en ressaisie, recherche, attente ou admin`;
            }
            return (
              <li key={lever.key} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
                <p className="flex items-baseline justify-between gap-3">
                  <span className="font-semibold">
                    {lever.label} <span className="font-normal text-muted">· {lever.hint}</span>
                  </span>
                  <span className="shrink-0 text-sm text-muted tabular-nums">
                    {points.length} irritant{points.length > 1 ? "s" : ""}
                  </span>
                </p>
                {fact ? <p className="text-sm">{fact}</p> : null}
                {points[0] ? (
                  <p className="text-sm text-muted">Priorité n°1 : {points[0].description}</p>
                ) : null}
              </li>
            );
          })}
        </ul>
        <Link
          href={`/admin/audits/${detail.id}?onglet=irritants`}
          className="text-sm font-semibold text-forest-light underline-offset-4 hover:underline"
        >
          Ranger les irritants par levier
        </Link>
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
  href,
  count,
  compact = false,
}: {
  href: string;
  count: number;
  compact?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full font-semibold text-forest-deep",
        compact
          ? "min-h-9 px-2 text-xs hover:bg-forest/5"
          : "min-h-10 self-start bg-surface px-3 text-sm",
      )}
    >
      <Radio aria-hidden="true" className="size-3.5" />
      Zoom terrain{count > 0 ? ` · ${count} observation${count > 1 ? "s" : ""}` : ""}
    </Link>
  );
}
