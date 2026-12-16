import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { SampleCapture } from "@/components/audits/sample-capture";
import { requireSuperAdmin } from "@/lib/auth/current-user";
import { getFieldAudit } from "@/lib/data/field-audits";
import { uuidSchema } from "@/lib/validation/schemas";

export const metadata: Metadata = { title: "Relevés de journée" };

/** Relevés de journée en plein écran : un toucher toutes les N minutes. */
export default async function SamplesPage({ params }: PageProps<"/admin/audits/[id]/releves">) {
  await requireSuperAdmin();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const detail = await getFieldAudit(id);
  if (!detail) notFound();

  return (
    <SampleCapture
      auditId={detail.id}
      title="Relevés de journée"
      subtitle={detail.client_name}
      intervalMinutes={detail.sample_interval_minutes}
      closeHref={`/admin/audits/${detail.id}?onglet=releves`}
      samples={detail.samples.map((s) => ({
        id: s.id,
        sampledAt: s.sampled_at,
        activity: s.activity,
      }))}
    />
  );
}
