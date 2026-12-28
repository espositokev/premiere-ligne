import { ChevronRight, ClipboardList, Plus, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { DealBoard } from "@/components/crm/deal-board";
import { ListFilter } from "@/components/crm/list-filter";
import { PortfolioDot } from "@/components/crm/portfolio-dot";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { TabsNav } from "@/components/ui/tabs-nav";
import { requireSuperAdmin } from "@/lib/auth/current-user";
import { now } from "@/lib/clock";
import { listDeals, pendingQuotes, type DealListItem } from "@/lib/data/crm";
import {
  dueLabel,
  filterChoices,
  formatDay,
  formatEuros,
  isPortfolioKey,
  parisDay,
  PORTFOLIOS,
  stageLabel,
} from "@/lib/domain/crm";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "cours", label: "En cours", status: "en_cours" },
  { key: "clients", label: "Clients", status: "client" },
  { key: "perdus", label: "Perdus", status: "perdu" },
] as const;

export async function generateMetadata({
  params,
}: PageProps<"/admin/portefeuilles/[portfolio]">): Promise<Metadata> {
  const { portfolio } = await params;
  return { title: isPortfolioKey(portfolio) ? PORTFOLIOS[portfolio].label : "Portefeuille" };
}

export default async function PortfolioPage({
  params,
  searchParams,
}: PageProps<"/admin/portefeuilles/[portfolio]">) {
  await requireSuperAdmin();
  const { portfolio } = await params;
  if (!isPortfolioKey(portfolio)) notFound();
  const { onglet, vue, etape, activite, zone, ajoutes } = await searchParams;
  const p = PORTFOLIOS[portfolio];
  const tab = TABS.find((t) => t.key === onglet) ?? TABS[0];
  const view = vue === "liste" ? "liste" : "etapes";
  const stage = p.stages.find((s) => s.key === etape)?.key ?? null;

  const [deals, quotes] = await Promise.all([listDeals(portfolio), pendingQuotes()]);
  const today = parisDay(now());
  const ofTab = deals.filter((d) => d.status === tab.status);
  const sectors = filterChoices(deals.map((d) => d.sector));
  const zones = filterChoices(deals.map((d) => d.zone));
  const sector = sectors.find((v) => v === activite) ?? null;
  const area = zones.find((v) => v === zone) ?? null;
  const rows = ofTab.filter((d) => (!sector || d.sector === sector) && (!area || d.zone === area));
  const base = `/admin/portefeuilles/${portfolio}`;
  /** Même page, avec un réglage changé ; les autres filtres restent. */
  const href = (change: Record<string, string | null>) => {
    const query = new URLSearchParams();
    const all = {
      onglet: tab.key === "cours" ? null : tab.key,
      vue: view === "liste" ? "liste" : null,
      etape: stage,
      activite: sector,
      zone: area,
      ...change,
    };
    for (const [key, value] of Object.entries(all)) if (value) query.set(key, value);
    const text = query.toString();
    return text ? `${base}?${text}` : base;
  };
  const active = deals.filter((d) => d.status === "en_cours").length;
  const groups = p.stages
    .filter((s) => !stage || s.key === stage)
    .map((s) => ({ ...s, rows: rows.filter((d) => d.stage === s.key) }))
    .filter((g) => g.rows.length > 0 || g.key === stage);

  const grouped = (
    <div className="flex flex-col gap-3">
      <ListFilter
        label="Étape"
        current={stage ?? "toutes"}
        options={[
          { value: "toutes", label: "Toutes les étapes", href: href({ etape: null }) },
          ...p.stages.map((s) => ({
            value: s.key,
            label: s.label,
            href: href({ etape: s.key }),
          })),
        ]}
      />
      {groups.map((g) => (
        <details
          key={g.key}
          open
          className="group overflow-hidden rounded-(--radius-card) border border-line bg-surface"
        >
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 px-4 font-semibold [&::-webkit-details-marker]:hidden">
            <ChevronRight
              aria-hidden="true"
              className="size-4 shrink-0 transition-transform duration-150 group-open:rotate-90 motion-reduce:transition-none"
            />
            <span className="flex-1">{g.label}</span>
            <span className="font-medium text-muted tabular-nums">{g.rows.length}</span>
          </summary>
          <ul className="divide-y divide-line border-t border-line">
            {g.rows.map((d) => (
              <DealRow key={d.id} deal={d} today={today} />
            ))}
            {g.rows.length === 0 ? (
              <li className="px-4 py-3 text-muted">Personne à cette étape.</li>
            ) : null}
          </ul>
        </details>
      ))}
    </div>
  );

  const filters =
    sectors.length > 1 || zones.length > 1 ? (
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:gap-6">
        {sectors.length > 1 ? (
          <ListFilter
            label="Activité"
            current={sector ?? ""}
            options={[
              { value: "", label: "Toutes", href: href({ activite: null }) },
              ...sectors.map((v) => ({
                value: v,
                label: `${v} (${ofTab.filter((d) => d.sector === v && (!area || d.zone === area)).length})`,
                href: href({ activite: v }),
              })),
            ]}
          />
        ) : null}
        {zones.length > 1 ? (
          <ListFilter
            label="Zone"
            current={area ?? ""}
            options={[
              { value: "", label: "Toutes", href: href({ zone: null }) },
              ...zones.map((v) => ({ value: v, label: v, href: href({ zone: v }) })),
            ]}
          />
        ) : null}
      </div>
    ) : null;

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/admin/portefeuilles" className="font-semibold text-link hover:underline">
          ← Portefeuilles
        </Link>
      </p>
      <PageHeader
        title={p.label}
        description={
          <span className="flex items-baseline gap-2">
            <PortfolioDot portfolio={portfolio} className="size-2.5" />
            <span>
              {active} {active > 1 ? p.noun[1] : p.noun[0]} en cours
              {quotes[portfolio] ? ` · ${formatEuros(quotes[portfolio])} de devis en attente` : ""}
            </span>
          </span>
        }
        action={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href={`${base}/coller`}>Coller une liste</Link>
            </Button>
            <Button asChild>
              <Link href={`/admin/fiches/nouvelle?portefeuille=${portfolio}`}>
                <Plus aria-hidden="true" />
                Ajouter
              </Link>
            </Button>
          </div>
        }
      />
      {typeof ajoutes === "string" && /^\d{1,3}$/.test(ajoutes) ? (
        <p
          role="status"
          className="mb-4 rounded-(--radius-control) bg-fluo/25 px-4 py-3 font-medium"
        >
          {ajoutes === "0"
            ? "Aucune nouvelle fiche : ces entreprises étaient déjà là."
            : `${ajoutes} fiche${Number(ajoutes) > 1 ? "s" : ""} ajoutée${Number(ajoutes) > 1 ? "s" : ""}.`}
        </p>
      ) : null}
      <TabsNav
        label={p.label}
        current={tab.key}
        tabs={TABS.map((t) => ({
          key: t.key,
          label: `${t.label} (${deals.filter((d) => d.status === t.status).length})`,
          href: href({ onglet: t.key === "cours" ? null : t.key, etape: null }),
        }))}
      />
      {ofTab.length ? filters : null}
      {ofTab.length > 0 && rows.length === 0 ? (
        <p className="text-muted">Personne avec ces filtres.</p>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Users}
          title={
            tab.key === "cours"
              ? "Personne en cours"
              : tab.key === "clients"
                ? "Pas encore de client"
                : "Aucun dossier perdu"
          }
          text={
            tab.key === "cours"
              ? "Ajoutez une entreprise, ou collez une liste d'un coup."
              : tab.key === "clients"
                ? "Un dossier livré se range ici, avec une date pour reprendre contact."
                : undefined
          }
        />
      ) : tab.key === "cours" ? (
        <>
          <nav aria-label="Présentation" className="mb-4 hidden lg:block">
            <ul className="inline-flex gap-1 rounded-(--radius-card) bg-line p-1">
              {(
                [
                  ["etapes", "Étapes"],
                  ["liste", "Liste"],
                ] as const
              ).map(([key, label]) => (
                <li key={key}>
                  <Link
                    href={href({ vue: key === "liste" ? "liste" : null })}
                    scroll={false}
                    aria-current={view === key ? "true" : undefined}
                    className={cn(
                      "flex min-h-10 items-center rounded-(--radius-control) px-5 text-sm font-semibold transition-colors duration-100",
                      view === key ? "bg-surface text-ink" : "text-muted hover:text-ink",
                    )}
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {view === "etapes" ? (
            <div className="hidden lg:block">
              <DealBoard
                stages={p.stages}
                cards={rows.map((d) => ({
                  id: d.id,
                  stage: d.stage,
                  title: d.company,
                  detail:
                    [d.contact, d.need ?? d.sector, d.city].filter(Boolean).join(" · ") || null,
                  due: when(d, today),
                  late: d.nextOn !== null && d.nextOn < today,
                }))}
              />
            </div>
          ) : null}
          <div className={view === "etapes" ? "lg:hidden" : undefined}>{grouped}</div>
        </>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-(--radius-card) border border-line bg-surface">
          {rows.map((d) => (
            <DealRow key={d.id} deal={d} today={today} closed />
          ))}
        </ul>
      )}
      {portfolio === "ia" || portfolio === "formation" ? (
        <p className="mt-6 text-sm">
          <Link
            href={portfolio === "ia" ? "/admin/audits" : "/admin/contacts"}
            className="inline-flex items-center gap-2 font-semibold text-link hover:underline"
          >
            <ClipboardList aria-hidden="true" className="size-4" />
            {portfolio === "ia" ? "Tous les audits terrain" : "Toutes les demandes du guide"}
          </Link>
        </p>
      ) : null}
    </>
  );
}

/** Sans date prévue, la priorité dit qui appeler en premier. */
function when(deal: DealListItem, today: string): string {
  if (deal.nextOn) return dueLabel(deal.nextOn, deal.nextAt, today);
  return deal.priority ? `Priorité ${deal.priority}` : "Rien de prévu";
}

function summary(deal: DealListItem): string {
  return [deal.need, deal.sector, deal.city].filter(Boolean).join(" · ");
}

function DealRow({
  deal,
  today,
  closed = false,
}: {
  deal: DealListItem;
  today: string;
  closed?: boolean;
}) {
  const late = deal.status !== "perdu" && deal.nextOn !== null && deal.nextOn < today;
  return (
    <li>
      <Link
        href={`/admin/fiches/${deal.id}`}
        className="grid min-h-14 grid-cols-[1fr_auto] items-center gap-x-4 px-4 py-2.5 transition-colors duration-100 hover:bg-bone active:bg-bone lg:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1.6fr)_9rem]"
      >
        <span className="min-w-0">
          <span className="block truncate font-semibold">{deal.name}</span>
          <span className="block truncate text-sm text-muted lg:hidden">
            {closed
              ? `Dernière étape : ${stageLabel(deal.portfolio, deal.stage).toLowerCase()}`
              : summary(deal) || deal.nextLabel}
          </span>
        </span>
        <span className="hidden truncate text-sm text-muted lg:block">{summary(deal)}</span>
        <span className="hidden truncate text-sm lg:block">
          {closed
            ? stageLabel(deal.portfolio, deal.stage)
            : deal.hasMockup && !deal.nextOn
              ? "Maquette prête"
              : deal.nextLabel}
        </span>
        <span
          className={cn(
            "text-right text-sm font-semibold tabular-nums",
            late ? "text-danger" : "text-link",
          )}
        >
          {deal.status === "perdu"
            ? deal.closedAt
              ? formatDay(parisDay(new Date(deal.closedAt)), today).replace(/^\S+ /, "")
              : ""
            : when(deal, today)}
        </span>
      </Link>
    </li>
  );
}
