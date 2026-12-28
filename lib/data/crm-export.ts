import "server-only";

import { requireSuperAdmin } from "@/lib/auth/current-user";
import { PORTFOLIOS, readChecks, stageLabel, type DealStatus } from "@/lib/domain/crm";
import { createClient } from "@/lib/supabase/server";

const PAGE = 1000;

/** La base rend 1000 lignes au plus par appel : on lit tout, page par page. */
async function readAll<T>(
  read: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error } = await read(rows.length, rows.length + PAGE - 1);
    if (error) throw new Error(`Export du CRM : ${error.message}`);
    rows.push(...(data ?? []));
    if ((data ?? []).length < PAGE) return rows;
  }
}

function groupBy<T extends { deal_id: string }>(rows: T[]): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const row of rows) map.set(row.deal_id, [...(map.get(row.deal_id) ?? []), row]);
  return map;
}

const STATUS: Record<DealStatus, string> = {
  en_cours: "En cours",
  client: "Client",
  perdu: "Perdu",
};
const QUOTE = { envoye: "en attente", accepte: "accepté", refuse: "refusé" };

/** Toutes les fiches, une ligne chacune, avec tout ce qui y est noté. */
export async function exportDeals(): Promise<{ header: string[]; rows: (string | null)[][] }> {
  await requireSuperAdmin();
  const db = await createClient();
  const [deals, companies, events, tasks, options, quotes] = await Promise.all([
    readAll((a, b) => db.from("crm_deals").select("*").order("created_at").order("id").range(a, b)),
    readAll((a, b) => db.from("crm_companies").select("*").order("id").range(a, b)),
    readAll((a, b) =>
      db.from("crm_events").select("*").order("created_at").order("id").range(a, b),
    ),
    readAll((a, b) => db.from("crm_tasks").select("*").order("due_on").order("id").range(a, b)),
    readAll((a, b) =>
      db.from("crm_options").select("*").order("created_at").order("id").range(a, b),
    ),
    readAll((a, b) =>
      db.from("crm_quotes").select("*").order("created_at").order("id").range(a, b),
    ),
  ]);
  const company = new Map(companies.map((c) => [c.id, c]));
  const eventsOf = groupBy(events);
  const tasksOf = groupBy(tasks);
  const optionsOf = groupBy(options);
  const quotesOf = groupBy(quotes);
  const day = (iso: string) =>
    new Date(iso).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" });

  const header = [
    "Portefeuille",
    "Situation",
    "Étape",
    "Entreprise",
    "Domaine d'activité",
    "Contact",
    "Fonction",
    "Téléphone",
    "Email",
    "Ville",
    "Adresse",
    "Effectif",
    "Prochaine action",
    "Prévue le",
    "Informations",
    "Points abordés",
    "Notes",
    "Tâches",
    "Pistes",
    "Devis",
    "Historique",
  ];
  const rows = deals.map((d) => {
    const c = company.get(d.company_id);
    const p = PORTFOLIOS[d.portfolio];
    const details = (d.details ?? {}) as Record<string, unknown>;
    const checks = readChecks(d.details);
    const mine = eventsOf.get(d.id) ?? [];
    return [
      p.label,
      STATUS[d.status],
      stageLabel(d.portfolio, d.stage),
      c?.name ?? null,
      c?.sector ?? null,
      c?.contact_name ?? null,
      c?.contact_role ?? null,
      c?.phone ?? null,
      c?.email ?? null,
      c?.city ?? null,
      c?.address ?? null,
      c?.headcount ?? null,
      d.next_label,
      d.next_on
        ? `${day(`${d.next_on}T12:00:00Z`)}${d.next_at ? ` ${d.next_at.slice(0, 5)}` : ""}`
        : null,
      p.fields
        .filter((f) => typeof details[f.key] === "string")
        .map((f) => `${f.label} : ${details[f.key]}`)
        .join("\n"),
      (p.checklists ?? [])
        .flatMap((l) => l.items)
        .filter((i) => checks[i.key]?.done || checks[i.key]?.answer)
        .map((i) => `${i.label} : ${checks[i.key]!.answer || "oui"}`)
        .join("\n"),
      mine
        .filter((e) => e.kind === "note")
        .map((e) => `${day(e.created_at)} : ${e.content}`)
        .join("\n"),
      (tasksOf.get(d.id) ?? [])
        .map(
          (t) => `${t.title} (${t.done_at ? "faite" : `pour le ${day(`${t.due_on}T12:00:00Z`)}`})`,
        )
        .join("\n"),
      (optionsOf.get(d.id) ?? [])
        .map((o) => `${o.title} : ${o.price} € HT${o.chosen ? ", choisie" : ""}`)
        .join("\n"),
      (quotesOf.get(d.id) ?? [])
        .map(
          (q) =>
            `${q.label} : ${q.amount} € HT, ${day(`${q.sent_on}T12:00:00Z`)}, ${QUOTE[q.status]}`,
        )
        .join("\n"),
      mine
        .filter((e) => e.kind !== "note")
        .map((e) => `${day(e.created_at)} : ${e.content}`)
        .join("\n"),
    ];
  });
  // Un nom venu du formulaire public ne doit pas devenir une formule dans le tableur.
  const safe = (v: string | null) => (v && /^(?:[=+\-\t\r]|@\S*\()/.test(v) ? `'${v}` : v);
  return { header, rows: rows.map((r) => r.map(safe)) };
}
