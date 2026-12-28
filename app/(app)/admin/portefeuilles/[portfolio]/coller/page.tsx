import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page";
import { requireSuperAdmin } from "@/lib/auth/current-user";
import { listSectors } from "@/lib/data/crm";
import { isPortfolioKey, PASTE_MAX_ROWS, PORTFOLIOS } from "@/lib/domain/crm";

import { PasteForm } from "./paste-form";

export const metadata: Metadata = { title: "Coller une liste" };

export default async function PasteListPage({
  params,
}: PageProps<"/admin/portefeuilles/[portfolio]/coller">) {
  await requireSuperAdmin();
  const { portfolio } = await params;
  if (!isPortfolioKey(portfolio)) notFound();
  return (
    <>
      <p className="mb-2 text-sm">
        <Link
          href={`/admin/portefeuilles/${portfolio}`}
          className="font-semibold text-link hover:underline"
        >
          ← {PORTFOLIOS[portfolio].label}
        </Link>
      </p>
      <PageHeader
        title="Coller une liste"
        description={`Une entreprise par ligne, ${PASTE_MAX_ROWS} au plus. Celles qui sont déjà dans ce portefeuille ne sont pas ajoutées deux fois.`}
      />
      <Card className="max-w-2xl">
        <PasteForm portfolio={portfolio} sectors={await listSectors()} />
      </Card>
    </>
  );
}
