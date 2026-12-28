import { Download, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PortfolioDot } from "@/components/crm/portfolio-dot";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page";
import { requireSuperAdmin } from "@/lib/auth/current-user";
import { now } from "@/lib/clock";
import { listDeals, pendingQuotes } from "@/lib/data/crm";
import { formatEuros, parisDay, PORTFOLIO_KEYS, PORTFOLIOS } from "@/lib/domain/crm";

export const metadata: Metadata = { title: "Portefeuilles" };

export default async function PortfoliosPage() {
  await requireSuperAdmin();
  const [deals, quotes] = await Promise.all([listDeals(), pendingQuotes()]);
  const today = parisDay(now());
  const clients = deals.filter((d) => d.status === "client").length;

  return (
    <>
      <PageHeader
        title="Portefeuilles"
        action={
          <Button asChild>
            <Link href="/admin/fiches/nouvelle">
              <Plus aria-hidden="true" />
              Ajouter un contact
            </Link>
          </Button>
        }
      />
      <ul className="grid gap-2.5 lg:grid-cols-2">
        {PORTFOLIO_KEYS.map((key) => {
          const p = PORTFOLIOS[key];
          const mine = deals.filter((d) => d.portfolio === key);
          const active = mine.filter((d) => d.status === "en_cours").length;
          const due = mine.filter((d) => d.status !== "perdu" && d.nextOn && d.nextOn <= today);
          const late = due.filter((d) => d.nextOn! < today).length;
          return (
            <li key={key}>
              <Link
                href={`/admin/portefeuilles/${key}`}
                className="flex min-h-20 items-center justify-between gap-4 rounded-(--radius-card) border border-line bg-surface px-4 py-3.5 transition-colors duration-100 hover:border-brand active:bg-bone"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <PortfolioDot portfolio={key} className="size-3.5" />
                  <span className="min-w-0">
                    <span className="block font-display text-lg font-semibold">{p.label}</span>
                    <span className="block text-sm text-muted">
                      {active} {active > 1 ? p.noun[1] : p.noun[0]} en cours
                      {quotes[key] ? ` · ${formatEuros(quotes[key])} de devis en attente` : ""}
                    </span>
                  </span>
                </span>
                <span className="shrink-0 text-right text-sm">
                  <span className="block font-semibold">
                    {due.length ? `${due.length} à contacter` : "À jour"}
                  </span>
                  {late ? (
                    <span className="block font-semibold text-danger">{late} en retard</span>
                  ) : null}
                </span>
              </Link>
            </li>
          );
        })}
        <li>
          <Link
            href="/admin/clients"
            className="flex min-h-20 items-center justify-between gap-4 rounded-(--radius-card) border border-line bg-brand/6 px-4 py-3.5 transition-colors duration-100 hover:border-brand"
          >
            <span>
              <span className="block font-display text-lg font-semibold">Fichier clients</span>
              <span className="block text-sm text-muted">Vendu et livré, toutes activités</span>
            </span>
            <span className="shrink-0 text-sm font-semibold">
              {clients} client{clients > 1 ? "s" : ""}
            </span>
          </Link>
        </li>
      </ul>
      {deals.length ? (
        <div className="mt-8 flex flex-col items-start gap-2">
          <Button asChild variant="outline">
            <a href="/admin/export/fiches" download>
              <Download aria-hidden="true" />
              Télécharger mes fiches
            </a>
          </Button>
          <p className="text-sm text-muted">
            Une copie de tout, à ouvrir dans un tableur. Une fois par semaine suffit.
          </p>
        </div>
      ) : null}
    </>
  );
}
