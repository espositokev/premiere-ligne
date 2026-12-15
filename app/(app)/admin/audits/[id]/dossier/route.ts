import { NextResponse, type NextRequest } from "next/server";

import { getCurrentUser } from "@/lib/auth/current-user";
import { getFieldAudit, toDossierInput } from "@/lib/data/field-audits";
import { buildAuditDossier, dossierFileName } from "@/lib/domain/field-audit";
import { uuidSchema } from "@/lib/validation/schemas";

/** Téléchargement du dossier d'audit en Markdown, à joindre à une conversation avec Claude. */
export async function GET(
  _request: NextRequest,
  { params }: RouteContext<"/admin/audits/[id]/dossier">,
) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user?.isSuperAdmin || user.previewActorId)
    return new NextResponse("Accès refusé", { status: 403 });
  if (!uuidSchema.safeParse(id).success) return new NextResponse("Introuvable", { status: 404 });
  const detail = await getFieldAudit(id);
  if (!detail) return new NextResponse("Introuvable", { status: 404 });
  const body = buildAuditDossier(toDossierInput(detail));
  const fileName = dossierFileName(detail.client_name, detail.audit_date);
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "no-store",
    },
  });
}
