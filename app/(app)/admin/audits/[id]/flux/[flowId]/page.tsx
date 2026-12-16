import type { Metadata } from "next";
import Link from "next/link";

import { deleteAuditItem } from "@/app/actions/field-audits";
import { AutosaveField } from "@/components/audits/autosave";
import { FunnelTab } from "@/components/audits/funnel-tab";
import { ObservationFlow } from "@/components/audits/observation-flow";
import { SamplesTab } from "@/components/audits/samples-tab";
import { ToggleForm } from "@/components/org/toggle-form";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page";
import { flowKindLabel } from "@/lib/domain/field-audit";

import { loadFlow } from "./load";

export const metadata: Metadata = { title: "Flux d'audit" };

/** Un flux de l'audit, analysé avec sa méthode : parcours, observation en direct ou journée. */
export default async function FlowPage({ params }: PageProps<"/admin/audits/[id]/flux/[flowId]">) {
  const { detail, flow } = await loadFlow(params);
  const zoomOf = flow.stage_id ? detail.stages.find((st) => st.id === flow.stage_id) : undefined;
  const parent = zoomOf ? detail.flows.find((f) => f.id === zoomOf.flow_id) : undefined;

  return (
    <>
      <p className="mb-2 text-sm">
        <Link
          href={
            parent ? `/admin/audits/${detail.id}/flux/${parent.id}` : `/admin/audits/${detail.id}`
          }
          className="font-semibold text-forest-light hover:underline"
        >
          ← {parent ? parent.name : detail.client_name}
        </Link>
      </p>
      <PageHeader
        title={flow.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">{flowKindLabel(flow.kind)}</Badge>
            <span>{zoomOf ? `Zoom sur l'étape « ${zoomOf.name} »` : detail.client_name}</span>
          </span>
        }
      />
      <div className="flex flex-col gap-6">
        {flow.kind === "parcours" ? <FunnelTab detail={detail} flow={flow} /> : null}
        {flow.kind === "direct" ? <ObservationFlow detail={detail} flow={flow} /> : null}
        {flow.kind === "journee" ? <SamplesTab detail={detail} flow={flow} /> : null}

        <details className="rounded-(--radius-card) border border-line bg-surface">
          <summary className="flex min-h-12 cursor-pointer items-center px-4 text-sm font-semibold">
            Renommer ou supprimer ce flux
          </summary>
          <div className="flex flex-col gap-4 border-t border-line p-4">
            <AutosaveField
              table="field_audit_flows"
              id={flow.id}
              field="name"
              label="Nom du flux"
              defaultValue={flow.name}
            />
            <div>
              <ToggleForm
                action={deleteAuditItem}
                fields={{ id: flow.id, table: "field_audit_flows" }}
                label="Supprimer ce flux et ce qu'il contient"
                confirmLabel="Confirmer : tout ce flux sera supprimé"
                variant="ghost"
              />
            </div>
          </div>
        </details>
      </div>
    </>
  );
}
