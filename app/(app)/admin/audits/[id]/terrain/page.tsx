import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { FieldCapture } from "@/components/audits/field-capture";
import { requireSuperAdmin } from "@/lib/auth/current-user";
import { getFieldAudit } from "@/lib/data/field-audits";
import { uuidSchema } from "@/lib/validation/schemas";

export const metadata: Metadata = { title: "Mode terrain" };

/** Mode terrain : la frise des étapes, en plein écran, pour noter vite pendant l'observation. */
export default async function FieldCapturePage({
  params,
}: PageProps<"/admin/audits/[id]/terrain">) {
  await requireSuperAdmin();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const detail = await getFieldAudit(id);
  if (!detail) notFound();

  return (
    <FieldCapture
      auditId={detail.id}
      title={detail.flow_studied || "Observation"}
      subtitle={detail.client_name}
      closeHref={`/admin/audits/${detail.id}?onglet=observations`}
      steps={detail.steps.map((step) => {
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
