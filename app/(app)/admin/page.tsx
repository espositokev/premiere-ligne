import { PartyPopper, Plus, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { AgendaList } from "@/components/crm/agenda-list";
import { PortfolioDot } from "@/components/crm/portfolio-dot";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { requireSuperAdmin } from "@/lib/auth/current-user";
import { getAgenda } from "@/lib/data/crm";
import { formatDay, isPortfolioKey, PORTFOLIO_KEYS, PORTFOLIOS } from "@/lib/domain/crm";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Aujourd'hui" };

const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

export default async function TodayPage({ searchParams }: PageProps<"/admin">) {
  await requireSuperAdmin();
  const { activite } = await searchParams;
  const filter = isPortfolioKey(activite) ? activite : null;
  const { today, items, callsThisWeek, hasDeals } = await getAgenda();
  const shown = filter ? items.filter((i) => i.portfolio === filter) : items;
  const day = formatDay(today, today);
  // Seules les activités où il y a quelque chose à faire ont leur filtre.
  const keys = PORTFOLIO_KEYS.filter((k) => k === filter || items.some((i) => i.portfolio === k));

  return (
    <>
      <PageHeader
        title={day.charAt(0).toUpperCase() + day.slice(1)}
        description={`${plural(items.length, "chose", "choses")} à faire. ${plural(callsThisWeek, "appel", "appels")} cette semaine.`}
        action={
          <Button asChild>
            <Link href="/admin/fiches/nouvelle">
              <Plus aria-hidden="true" />
              Ajouter un contact
            </Link>
          </Button>
        }
      />
      {keys.length > 1 || filter ? (
        <nav
          aria-label="Filtrer par activité"
          className="-mx-4 mb-4 [scrollbar-width:none] overflow-x-auto px-4 sm:mx-0 sm:px-0"
        >
          <ul className="flex gap-2">
            {[null, ...keys].map((key) => (
              <li key={key ?? "tout"}>
                <Link
                  href={key ? `/admin?activite=${key}` : "/admin"}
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
                  {key ? PORTFOLIOS[key].short : "Tout"}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
      {shown.length ? (
        <AgendaList items={shown} />
      ) : hasDeals ? (
        <EmptyState
          icon={PartyPopper}
          title="Tout est fait pour aujourd'hui"
          text="Un bon moment pour appeler de nouvelles entreprises."
          action={
            <Button asChild variant="outline">
              <Link href="/admin/portefeuilles">Voir les portefeuilles</Link>
            </Button>
          }
        />
      ) : (
        <EmptyState
          icon={Users}
          title="Votre liste est vide"
          text="Ajoutez une première entreprise, ou collez une liste dans un portefeuille."
          action={
            <Button asChild variant="outline">
              <Link href="/admin/portefeuilles">Voir les portefeuilles</Link>
            </Button>
          }
        />
      )}
    </>
  );
}
