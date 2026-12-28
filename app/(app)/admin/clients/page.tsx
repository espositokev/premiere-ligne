import { Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PortfolioDot } from "@/components/crm/portfolio-dot";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { requireSuperAdmin } from "@/lib/auth/current-user";
import { now } from "@/lib/clock";
import { listClients } from "@/lib/data/crm";
import {
  dueLabel,
  formatEuros,
  isPortfolioKey,
  parisDay,
  PORTFOLIO_KEYS,
  PORTFOLIOS,
} from "@/lib/domain/crm";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Fichier clients" };

export default async function ClientsPage({ searchParams }: PageProps<"/admin/clients">) {
  await requireSuperAdmin();
  const { activite } = await searchParams;
  const filter = isPortfolioKey(activite) ? activite : null;
  const all = await listClients();
  const rows = filter ? all.filter((c) => c.portfolio === filter) : all;
  const keys = PORTFOLIO_KEYS.filter((k) => k === filter || all.some((c) => c.portfolio === k));
  const today = parisDay(now());

  return (
    <>
      <PageHeader
        title="Fichier clients"
        description="Vendu, livré, rien à faire pour l'instant. Le moment venu, la personne revient dans « Aujourd'hui »."
      />
      {keys.length > 1 || filter ? (
        <nav
          aria-label="Filtrer par activité"
          className="-mx-4 mb-4 [scrollbar-width:none] overflow-x-auto px-4 sm:mx-0 sm:px-0"
        >
          <ul className="flex gap-2">
            {[null, ...keys].map((key) => (
              <li key={key ?? "tous"}>
                <Link
                  href={key ? `/admin/clients?activite=${key}` : "/admin/clients"}
                  scroll={false}
                  aria-current={key === filter ? "true" : undefined}
                  className={cn(
                    "flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold whitespace-nowrap transition-colors duration-100",
                    key === filter
                      ? "border-forest bg-forest text-on-forest"
                      : "border-line bg-surface hover:border-brand",
                  )}
                >
                  {key ? <PortfolioDot portfolio={key} className="size-2.5" /> : null}
                  {key ? PORTFOLIOS[key].short : "Tous"}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
      {rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Pas encore de client"
          text="Quand tout est livré, « Ranger dans les clients » sur la fiche l'amène ici."
        />
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-(--radius-card) border border-line bg-surface">
          {rows.map((c) => (
            <li key={c.id}>
              <Link
                href={`/admin/fiches/${c.id}`}
                className="flex min-h-16 items-center justify-between gap-4 px-4 py-3 transition-colors duration-100 hover:bg-bone active:bg-bone"
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{c.name}</span>
                  <span className="flex items-center gap-2 text-sm text-muted">
                    <PortfolioDot portfolio={c.portfolio} />
                    <span className="truncate">
                      {[
                        PORTFOLIOS[c.portfolio].short,
                        c.bought,
                        c.amount ? formatEuros(c.amount) : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                </span>
                <span className="shrink-0 text-right text-sm">
                  <span className="block text-muted">À recontacter</span>
                  <span className="block font-semibold">
                    {c.nextOn ? dueLabel(c.nextOn, null, today) : "Sans date"}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
