import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { FieldCapture } from "@/components/audits/field-capture";

import { loadFlow } from "../load";

export const metadata: Metadata = { title: "Mode terrain" };

/** Mode terrain : la frise des étapes, en plein écran, pour noter vite pendant l'observation. */
export default async function FieldCapturePage({
  params,
}: PageProps<"/admin/audits/[id]/flux/[flowId]/terrain">) {
  const { detail, flow } = await loadFlow(params);
  if (flow.kind !== "direct") notFound();
  const steps = detail.steps.filter((s) => s.flow_id === flow.id);

  return (
    <FieldCapture
      auditId={detail.id}
      flowId={flow.id}
      title={flow.name}
      subtitle={flow.stage_id ? `${detail.client_name} · zoom sur le parcours` : detail.client_name}
      closeHref={`/admin/audits/${detail.id}/flux/${flow.id}`}
      steps={steps.map((step) => {
        const files = detail.files.filter((f) => f.stepId === step.id);
        return {
          id: step.id,
          capturedAt: step.captured_at,
          quickNote: step.quick_note,
          tags: step.tags,
          photoCount: files.filter((f) => f.isImage).length,
          voiceCount: files.filter((f) => f.isAudio).length,
          transcript: step.voice_transcript,
        };
      })}
    />
  );
}
