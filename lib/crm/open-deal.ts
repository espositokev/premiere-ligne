import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { now } from "@/lib/clock";
import { firstStage, parisDay, PORTFOLIOS, toWeekday, type PortfolioKey } from "@/lib/domain/crm";
import type { Database } from "@/lib/supabase/types";

type Db = SupabaseClient<Database>;

export type CompanyInput = {
  name: string;
  contact_name?: string | null;
  contact_role?: string | null;
  phone?: string | null;
  email?: string | null;
  city?: string | null;
  address?: string | null;
  sector?: string | null;
  headcount?: string | null;
};

export async function addEvent(
  db: Db,
  dealId: string,
  kind: "note" | "appel" | "etape" | "devis" | "creation",
  content: string,
) {
  const { error } = await db.from("crm_events").insert({ deal_id: dealId, kind, content });
  if (error) console.error("[crm] historique", error.message);
}

/**
 * Ajoute une entreprise dans un portefeuille. Une entreprise déjà connue (même nom) n'est pas
 * notée deux fois : elle reçoit seulement un nouveau dossier.
 */
export async function openDeal(
  db: Db,
  portfolio: PortfolioKey,
  company: CompanyInput,
  source: string,
  details: Record<string, string> = {},
): Promise<{ id: string; created: boolean } | { error: string }> {
  // « % » et « _ » sont des jokers pour ilike : on les neutralise.
  const pattern = company.name.replace(/[\\%_]/g, "\\$&");
  const { data: known, error: readError } = await db
    .from("crm_companies")
    .select("id")
    .ilike("name", pattern)
    .limit(1)
    .maybeSingle();
  if (readError) return { error: readError.message };

  let companyId = known?.id;
  if (!companyId) {
    const { data, error } = await db.from("crm_companies").insert(company).select("id").single();
    if (error || !data) return { error: error?.message ?? "entreprise" };
    companyId = data.id;
  } else {
    const { data: existing } = await db
      .from("crm_deals")
      .select("id")
      .eq("company_id", companyId)
      .eq("portfolio", portfolio)
      .maybeSingle();
    if (existing) return { id: existing.id, created: false };
  }

  const { data: deal, error } = await db
    .from("crm_deals")
    .insert({
      company_id: companyId,
      portfolio,
      stage: firstStage(portfolio),
      source,
      details,
      next_label: "Premier contact",
      // Une liste collée attend dans le portefeuille : 100 noms d'un coup noieraient « Aujourd'hui ».
      next_on: source === "liste" ? null : toWeekday(parisDay(now())),
    })
    .select("id")
    .single();
  if (error || !deal) return { error: error?.message ?? "dossier" };
  await addEvent(db, deal.id, "creation", `Ajouté dans ${PORTFOLIOS[portfolio].label}`);
  return { id: deal.id, created: true };
}
