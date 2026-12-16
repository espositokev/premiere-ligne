import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SampleCapture } from "@/components/audits/sample-capture";

import { loadFlow } from "../load";

export const metadata: Metadata = { title: "Relevés de journée" };

/** Relevés de journée en plein écran : un toucher à intervalle régulier. */
export default async function SamplesPage({
  params,
}: PageProps<"/admin/audits/[id]/flux/[flowId]/releves">) {
  const { detail, flow } = await loadFlow(params);
  if (flow.kind !== "journee") notFound();

  return (
    <SampleCapture
      flowId={flow.id}
      title={flow.name}
      subtitle={detail.client_name}
      intervalMinutes={flow.sample_interval_minutes}
      closeHref={`/admin/audits/${detail.id}/flux/${flow.id}`}
      samples={detail.samples
        .filter((s) => s.flow_id === flow.id)
        .map((s) => ({ id: s.id, sampledAt: s.sampled_at, activity: s.activity }))}
    />
  );
}
