import "server-only";

import { requireSuperAdmin } from "@/lib/auth/current-user";
import { now } from "@/lib/clock";
import {
  buildAgenda,
  compareDeals,
  dealName,
  filterChoices,
  parisDay,
  PORTFOLIO_KEYS,
  PORTFOLIOS,
  readChecks,
  type AgendaItem,
  type CheckAnswers,
  type DealStatus,
  type FieldChoices,
  type PortfolioKey,
  type QuoteStatus,
} from "@/lib/domain/crm";
import { phonesIn } from "@/lib/domain/phone";
import { createClient } from "@/lib/supabase/server";

type CompanyLite = {
  name: string;
  contact_name: string | null;
  phone: string | null;
  city: string | null;
  sector: string | null;
};

function fail(step: string, message: string): never {
  console.error(`[crm] ${step}`, message);
  throw new Error("Lecture du CRM impossible");
}

export type DealListItem = {
  id: string;
  portfolio: PortfolioKey;
  stage: string;
  status: DealStatus;
  company: string;
  contact: string | null;
  city: string | null;
  name: string;
  nextLabel: string | null;
  nextOn: string | null;
  nextAt: string | null;
  lastContactAt: string | null;
  closedAt: string | null;
  followups: number;
  need: string | null;
  sector: string | null;
  zone: string | null;
  priority: number | null;
  reviews: number | null;
  /** Une maquette est prête pour ce prospect. */
  hasMockup: boolean;
  /** Tous ses numéros connus : la fiche, mais aussi le constat et les réponses notées. */
  phones: string[];
};

/** Tous les dossiers (ou ceux d'un portefeuille), les plus urgents d'abord. */
export async function listDeals(portfolio?: PortfolioKey): Promise<DealListItem[]> {
  await requireSuperAdmin();
  const supabase = await createClient();
  let query = supabase
    .from("crm_deals")
    .select(
      "id, portfolio, stage, status, next_label, next_on, next_at, last_contact_at, closed_at, followups, details, crm_companies(name, contact_name, phone, city, sector)",
    )
    .order("next_on", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: true })
    .limit(1000);
  if (portfolio) query = query.eq("portfolio", portfolio);
  const { data, error } = await query;
  if (error) fail("liste", error.message);
  const rows = (data ?? []).map((row) => {
    const r = row as unknown as Omit<typeof row, "crm_companies"> & {
      crm_companies: CompanyLite | null;
    };
    const company = r.crm_companies?.name ?? "Sans nom";
    const contact = r.crm_companies?.contact_name ?? null;
    const details = toDetails(r.details);
    return {
      id: r.id,
      portfolio: r.portfolio,
      stage: r.stage,
      status: r.status,
      company,
      contact,
      city: r.crm_companies?.city ?? null,
      name: dealName(company, contact),
      nextLabel: r.next_label,
      nextOn: r.next_on,
      nextAt: r.next_at,
      lastContactAt: r.last_contact_at,
      closedAt: r.closed_at,
      followups: r.followups,
      need:
        details.besoin ??
        details.offre ??
        details.marques ??
        details.type ??
        details.compte ??
        null,
      sector: r.crm_companies?.sector ?? null,
      zone: details.zone ?? null,
      priority: toNumber(details.priorite),
      reviews: toNumber(details.avis_google),
      hasMockup: Boolean(details.maquette),
      phones: phonesIn(`${r.crm_companies?.phone ?? ""} ${JSON.stringify(r.details)}`),
    };
  });
  return rows.sort(compareDeals);
}

function toNumber(value: string | undefined): number | null {
  if (!value) return null;
  const n = Number(value.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/** Domaines d'activité déjà utilisés, proposés à la saisie. */
export async function listSectors(): Promise<string[]> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("crm_companies")
    .select("sector")
    .not("sector", "is", null)
    .limit(1000);
  if (error) fail("domaines d'activité", error.message);
  return filterChoices((data ?? []).map((c) => c.sector));
}

/** Script de vente du portefeuille, identique sur toutes ses fiches ; null s'il n'y en a pas. */
export async function getScript(portfolio: PortfolioKey): Promise<string | null> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("crm_scripts")
    .select("content")
    .eq("portfolio", portfolio)
    .maybeSingle();
  if (error) fail("script de vente", error.message);
  return data?.content ?? null;
}

/** Ce qui existe déjà dans chaque portefeuille, pour les champs à menu déroulant. */
export async function listFieldChoices(): Promise<FieldChoices> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.from("crm_deals").select("portfolio, details").limit(1000);
  if (error) fail("choix des menus", error.message);
  const rows = (data ?? []).map((d) => ({ portfolio: d.portfolio, details: toDetails(d.details) }));
  return Object.fromEntries(
    PORTFOLIO_KEYS.map((portfolio) => [
      portfolio,
      Object.fromEntries(
        PORTFOLIOS[portfolio].fields
          .filter((f) => f.choice)
          .map((f) => [
            f.key,
            filterChoices(
              rows.filter((r) => r.portfolio === portfolio).map((r) => r.details[f.key] ?? null),
            ),
          ]),
      ),
    ]),
  );
}

/** Tout ce qu'il y a à faire aujourd'hui, et le nombre d'appels de la semaine. */
export async function getAgenda(): Promise<{
  today: string;
  items: AgendaItem[];
  callsThisWeek: number;
  hasDeals: boolean;
}> {
  await requireSuperAdmin();
  const date = now();
  const today = parisDay(date);
  const supabase = await createClient();
  const weekday = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7;
  const monday = new Date(Date.parse(`${today}T00:00:00Z`) - weekday * 86_400_000).toISOString();

  const [deals, tasks, calls] = await Promise.all([
    listDeals(),
    supabase
      .from("crm_tasks")
      .select("id, deal_id, title, due_on")
      .is("done_at", null)
      .lte("due_on", today)
      .limit(500),
    supabase
      .from("crm_events")
      .select("id", { count: "exact", head: true })
      .eq("kind", "appel")
      .gte("created_at", monday),
  ]);
  if (tasks.error) fail("tâches du jour", tasks.error.message);
  if (calls.error) fail("appels de la semaine", calls.error.message);

  const byId = new Map(deals.map((d) => [d.id, d]));
  const items = buildAgenda(
    deals,
    (tasks.data ?? []).flatMap((t) => {
      const deal = byId.get(t.deal_id);
      return deal && deal.status !== "perdu"
        ? [
            {
              id: t.id,
              dealId: t.deal_id,
              portfolio: deal.portfolio,
              name: deal.name,
              title: t.title,
              dueOn: t.due_on,
            },
          ]
        : [];
    }),
    today,
  );
  return { today, items, callsThisWeek: calls.count ?? 0, hasDeals: deals.length > 0 };
}

/** Montant des devis envoyés et sans réponse, par portefeuille. */
export async function pendingQuotes(): Promise<Partial<Record<PortfolioKey, number>>> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("crm_quotes")
    .select("amount, crm_deals(portfolio, status)")
    .eq("status", "envoye")
    .limit(1000);
  if (error) fail("devis en attente", error.message);
  const totals: Partial<Record<PortfolioKey, number>> = {};
  for (const row of data ?? []) {
    const deal = (
      row as unknown as { crm_deals: { portfolio: PortfolioKey; status: DealStatus } | null }
    ).crm_deals;
    if (!deal || deal.status === "perdu") continue;
    totals[deal.portfolio] = (totals[deal.portfolio] ?? 0) + Number(row.amount);
  }
  return totals;
}

export type DealDetail = {
  id: string;
  companyId: string;
  portfolio: PortfolioKey;
  stage: string;
  status: DealStatus;
  nextLabel: string | null;
  nextOn: string | null;
  nextAt: string | null;
  followups: number;
  source: string | null;
  organizationId: string | null;
  closedAt: string | null;
  details: Record<string, string>;
  checks: CheckAnswers;
  company: {
    name: string;
    contactName: string | null;
    contactRole: string | null;
    phone: string | null;
    email: string | null;
    city: string | null;
    address: string | null;
    sector: string | null;
    headcount: string | null;
  };
  tasks: { id: string; title: string; dueOn: string; done: boolean }[];
  notes: { id: string; content: string; createdAt: string }[];
  history: { id: string; content: string; createdAt: string }[];
  options: {
    id: string;
    title: string;
    days: number | null;
    price: number;
    gain: string | null;
    chosen: boolean;
  }[];
  quotes: {
    id: string;
    label: string;
    amount: number;
    sentOn: string;
    status: QuoteStatus;
  }[];
  audits: { id: string; name: string; date: string | null; status: string }[];
  freeAudits: { id: string; name: string; date: string | null }[];
  siblings: { id: string; portfolio: PortfolioKey; stage: string; status: DealStatus }[];
};

function toDetails(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter((e): e is [string, string] => typeof e[1] === "string"),
  );
}

export async function getDeal(id: string): Promise<DealDetail | null> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data: deal, error } = await supabase
    .from("crm_deals")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) fail("fiche", error.message);
  if (!deal) return null;

  const [company, tasks, events, options, quotes, audits, siblings] = await Promise.all([
    supabase.from("crm_companies").select("*").eq("id", deal.company_id).single(),
    supabase.from("crm_tasks").select("*").eq("deal_id", id).order("due_on"),
    supabase
      .from("crm_events")
      .select("*")
      .eq("deal_id", id)
      .order("created_at", { ascending: false })
      .limit(300),
    supabase.from("crm_options").select("*").eq("deal_id", id).order("created_at"),
    supabase
      .from("crm_quotes")
      .select("*")
      .eq("deal_id", id)
      .order("created_at", { ascending: false }),
    deal.portfolio === "ia"
      ? supabase
          .from("field_audits")
          .select("id, client_name, audit_date, status, deal_id")
          .or(`deal_id.eq.${id},deal_id.is.null`)
          .order("audit_date", { ascending: false, nullsFirst: false })
      : null,
    supabase
      .from("crm_deals")
      .select("id, portfolio, stage, status")
      .eq("company_id", deal.company_id)
      .neq("id", id),
  ]);
  for (const result of [company, tasks, events, options, quotes, audits, siblings]) {
    if (result?.error) fail("détail de la fiche", result.error.message);
  }
  const c = company.data;
  if (!c) return null;
  const tasksRows = tasks.data ?? [];
  const eventRows = events.data ?? [];
  const auditRows = audits?.data ?? [];

  return {
    id: deal.id,
    companyId: deal.company_id,
    portfolio: deal.portfolio,
    stage: deal.stage,
    status: deal.status,
    nextLabel: deal.next_label,
    nextOn: deal.next_on,
    nextAt: deal.next_at,
    followups: deal.followups,
    source: deal.source,
    organizationId: deal.organization_id,
    closedAt: deal.closed_at,
    details: toDetails(deal.details),
    checks: readChecks(deal.details),
    company: {
      name: c.name,
      contactName: c.contact_name,
      contactRole: c.contact_role,
      phone: c.phone,
      email: c.email,
      city: c.city,
      address: c.address,
      sector: c.sector,
      headcount: c.headcount,
    },
    // À faire d'abord, puis les tâches faites.
    tasks: tasksRows
      .map((t) => ({ id: t.id, title: t.title, dueOn: t.due_on, done: t.done_at !== null }))
      .sort((a, b) => Number(a.done) - Number(b.done)),
    notes: eventRows
      .filter((e) => e.kind === "note")
      .map((e) => ({ id: e.id, content: e.content, createdAt: e.created_at })),
    history: eventRows
      .filter((e) => e.kind !== "note")
      .map((e) => ({ id: e.id, content: e.content, createdAt: e.created_at })),
    options: (options.data ?? []).map((o) => ({
      id: o.id,
      title: o.title,
      days: o.days === null ? null : Number(o.days),
      price: Number(o.price),
      gain: o.gain,
      chosen: o.chosen,
    })),
    quotes: (quotes.data ?? []).map((q) => ({
      id: q.id,
      label: q.label,
      amount: Number(q.amount),
      sentOn: q.sent_on,
      status: q.status,
    })),
    audits: auditRows
      .filter((a) => a.deal_id === id)
      .map((a) => ({ id: a.id, name: a.client_name, date: a.audit_date, status: a.status })),
    freeAudits: auditRows
      .filter((a) => a.deal_id === null && a.status !== "archive")
      .map((a) => ({ id: a.id, name: a.client_name, date: a.audit_date })),
    siblings: siblings.data ?? [],
  };
}

export type ClientRow = DealListItem & { bought: string | null; amount: number };

/** Fichier clients : tout ce qui est vendu et livré, avec ce qui a été acheté. */
export async function listClients(): Promise<ClientRow[]> {
  const deals = (await listDeals()).filter((d) => d.status === "client");
  if (!deals.length) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("crm_quotes")
    .select("deal_id, label, amount, created_at")
    .eq("status", "accepte")
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) fail("achats", error.message);
  return deals.map((deal) => {
    const quotes = (data ?? []).filter((q) => q.deal_id === deal.id);
    return {
      ...deal,
      bought: quotes.length ? [...new Set(quotes.map((q) => q.label))].join(", ") : null,
      amount: quotes.reduce((sum, q) => sum + Number(q.amount), 0),
    };
  });
}
