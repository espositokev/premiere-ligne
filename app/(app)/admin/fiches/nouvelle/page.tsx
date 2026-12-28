import type { Metadata } from "next";
import Link from "next/link";

import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page";
import { requireSuperAdmin } from "@/lib/auth/current-user";
import { listFieldChoices, listSectors } from "@/lib/data/crm";
import { isPortfolioKey } from "@/lib/domain/crm";

import { NewDealForm } from "./new-deal-form";

export const metadata: Metadata = { title: "Ajouter un contact" };

export default async function NewDealPage({ searchParams }: PageProps<"/admin/fiches/nouvelle">) {
  await requireSuperAdmin();
  const { portefeuille } = await searchParams;
  const [sectors, choices] = await Promise.all([listSectors(), listFieldChoices()]);
  const portfolio = isPortfolioKey(portefeuille) ? portefeuille : null;
  return (
    <>
      <p className="mb-2 text-sm">
        <Link
          href={portfolio ? `/admin/portefeuilles/${portfolio}` : "/admin/portefeuilles"}
          className="font-semibold text-link hover:underline"
        >
          ← Retour
        </Link>
      </p>
      <PageHeader title="Ajouter un contact" description="Le nom suffit, le reste peut attendre." />
      <Card className="max-w-2xl">
        <NewDealForm portfolio={portfolio ?? "formation"} sectors={sectors} choices={choices} />
      </Card>
    </>
  );
}
