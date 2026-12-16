import { ChevronRight, Layers } from "lucide-react";
import Link from "next/link";

import { FlowIcon } from "@/components/audits/flow-icons";
import { NewFlowButton, NewFlowDialog } from "@/components/audits/new-flow-dialog";
import { Card, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/page";
import { toSuggestionFlows, type FieldAuditDetail } from "@/lib/data/field-audits";
import { flowHighlights, flowKindLabel, LEVERS } from "@/lib/domain/field-audit";

/** L'audit en flux : une carte par flux analysé, le bouton « Nouveau flux » et les 3 leviers. */
export function FlowsOverview({ detail }: { detail: FieldAuditDetail }) {
  const flows = toSuggestionFlows(detail);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-bold">Les flux analysés</h2>
        <div className="hidden lg:block">
          <NewFlowButton />
        </div>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_18rem]">
        {flows.length === 0 ? (
          <EmptyState
            icon={Layers}
            title="Aucun flux pour l'instant"
            text="Un flux, c'est un processus du client à analyser : un parcours sur plusieurs jours, une observation en direct ou une journée entière."
          />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {flows.map((flow) => {
              const h = flowHighlights(flow);
              return (
                <li key={flow.id}>
                  <Link
                    href={`/admin/audits/${detail.id}/flux/${flow.id}`}
                    className="flex h-full gap-3 rounded-(--radius-card) border border-line bg-surface p-4 transition-transform duration-100 active:scale-[0.98]"
                  >
                    <FlowIcon kind={flow.kind} />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="text-xs font-semibold text-forest-light">
                        {flowKindLabel(flow.kind)}
                      </span>
                      <span className="font-semibold">{flow.name}</span>
                      <span className="text-sm text-muted">{h.meta}</span>
                      {h.alert ? (
                        <span className="text-xs font-semibold text-danger">{h.alert}</span>
                      ) : null}
                      {h.todo ? (
                        <span className="mt-1 self-start rounded-full bg-fluo px-2 py-0.5 text-xs font-semibold">
                          {h.todo}
                        </span>
                      ) : null}
                    </span>
                    <ChevronRight
                      aria-hidden="true"
                      className="size-5 shrink-0 self-center text-subtle"
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <Card className="flex flex-col gap-3">
          <CardTitle>Les 3 leviers</CardTitle>
          <ul className="flex flex-col gap-2 text-sm">
            {LEVERS.map((lever) => {
              const n = detail.painPoints.filter((p) => p.lever === lever.key).length;
              return (
                <li key={lever.key} className="flex justify-between gap-3">
                  <span>{lever.label}</span>
                  <span className="font-semibold tabular-nums">
                    {n} irritant{n > 1 ? "s" : ""}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="border-t border-line pt-3 text-xs text-muted">
            Tous les flux alimentent la synthèse et le même dossier pour Claude.
          </p>
        </Card>
      </div>
      <div className="sticky bottom-[calc(5.75rem+env(safe-area-inset-bottom,0px))] z-10 lg:hidden">
        <NewFlowButton floating />
      </div>
      <NewFlowDialog auditId={detail.id} />
    </div>
  );
}
