import type { Metadata } from "next";

import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page";
import { requireSuperAdmin } from "@/lib/auth/current-user";
import { getDeal } from "@/lib/data/crm";
import { uuidSchema } from "@/lib/validation/schemas";

import { NewAuditForm } from "./new-audit-form";

export const metadata: Metadata = { title: "Nouvel audit" };

export default async function NewFieldAuditPage({
  searchParams,
}: PageProps<"/admin/audits/nouveau">) {
  await requireSuperAdmin();
  const { fiche } = await searchParams;
  const dealId = uuidSchema.safeParse(fiche);
  const deal = dealId.success ? await getDeal(dealId.data) : null;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });
  return (
    <>
      <PageHeader
        title="Nouvel audit"
        description="Le reste se remplit pendant la journée, sur place."
      />
      <Card className="max-w-xl">
        <NewAuditForm
          today={today}
          deal={deal?.portfolio === "ia" ? { id: deal.id, name: deal.company.name } : null}
        />
      </Card>
    </>
  );
}
