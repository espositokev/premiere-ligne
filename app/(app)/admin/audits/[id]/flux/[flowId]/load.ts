import "server-only";

import { notFound } from "next/navigation";

import { requireSuperAdmin } from "@/lib/auth/current-user";
import { getFieldAudit } from "@/lib/data/field-audits";
import { uuidSchema } from "@/lib/validation/schemas";

/** L'audit et le flux demandés, réservés au super admin ; 404 sinon. */
export async function loadFlow(params: Promise<{ id: string; flowId: string }>) {
  await requireSuperAdmin();
  const { id, flowId } = await params;
  if (!uuidSchema.safeParse(id).success || !uuidSchema.safeParse(flowId).success) notFound();
  const detail = await getFieldAudit(id);
  const flow = detail?.flows.find((f) => f.id === flowId);
  if (!detail || !flow) notFound();
  return { detail, flow };
}
