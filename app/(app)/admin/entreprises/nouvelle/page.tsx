import type { Metadata } from "next";
import Link from "next/link";

import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page";
import { requireSuperAdmin } from "@/lib/auth/current-user";
import { getDeal } from "@/lib/data/crm";
import { listTemplates } from "@/lib/data/framework";
import { uuidSchema } from "@/lib/validation/schemas";

import { NewOrganizationForm } from "./new-organization-form";

export const metadata: Metadata = { title: "Nouvelle entreprise" };

export default async function NewOrganizationPage({
  searchParams,
}: PageProps<"/admin/entreprises/nouvelle">) {
  await requireSuperAdmin();
  const { fiche } = await searchParams;
  const dealId = uuidSchema.safeParse(fiche);
  const deal = dealId.success ? await getDeal(dealId.data) : null;
  const templates = await listTemplates({ publishedOnly: true });
  return (
    <>
      <Link href="/admin/entreprises" className="text-sm font-semibold text-link hover:underline">
        ← Entreprises
      </Link>
      <PageHeader
        className="mt-3"
        title="Nouvelle entreprise"
        description="Vous inviterez ensuite son responsable et ses managers."
      />
      <Card className="max-w-xl">
        <NewOrganizationForm
          templates={templates.map((t) => ({ id: t.id, name: t.name }))}
          deal={deal?.portfolio === "formation" ? { id: deal.id, name: deal.company.name } : null}
        />
      </Card>
    </>
  );
}
