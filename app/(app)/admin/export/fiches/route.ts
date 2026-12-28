import { NextResponse } from "next/server";

import { audit } from "@/lib/audit";
import { requireSuperAdmin } from "@/lib/auth/current-user";
import { now } from "@/lib/clock";
import { exportDeals } from "@/lib/data/crm-export";
import { parisDay } from "@/lib/domain/crm";
import { toCsv } from "@/lib/domain/dashboard";

/** Copie de toutes les fiches du CRM, lisible dans un tableur (super admin). */
export async function GET() {
  const user = await requireSuperAdmin();
  const { header, rows } = await exportDeals();
  await audit({ action: "export.csv", actorUserId: user.id, details: { table: "fiches CRM" } });
  return new NextResponse(toCsv(header, rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="fiches-premiere-ligne-${parisDay(now())}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
