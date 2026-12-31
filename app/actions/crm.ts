"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { addEvent, openDeal } from "@/lib/crm/open-deal";
import { listFieldChoices, listSectors } from "@/lib/data/crm";
import { requireSuperAdmin } from "@/lib/auth/current-user";
import { now } from "@/lib/clock";
import {
  addMonths,
  afterCall,
  formatEuros,
  formatDay,
  isCheckKey,
  knownSpelling,
  mockupCall,
  nextForStage,
  parisDay,
  parseDetails,
  parsePastedList,
  PORTFOLIO_KEYS,
  PORTFOLIOS,
  quoteFollowup,
  readChecks,
  stageAfterAcceptedQuote,
  stageIndex,
  stageLabel,
  toWeekday,
  addDays,
  type NextAction,
} from "@/lib/domain/crm";
import { formError, formSuccess, UNEXPECTED_ERROR, type FormState } from "@/lib/forms";
import type { Json } from "@/lib/supabase/types";
import { createClient } from "@/lib/supabase/server";
import { emailSchema, fieldErrors, uuidSchema } from "@/lib/validation/schemas";

const CHECK = "Vérifiez les champs indiqués.";
const INVALID = "Demande invalide.";

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `${max} caractères maximum`)
    .transform((v) => v || null);
const required = (max: number, message: string) =>
  z.string().trim().min(1, message).max(max, `${max} caractères maximum`);
const day = z
  .string()
  .trim()
  .refine((v) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)), "Date invalide");
const optionalDay = z.union([z.literal("").transform(() => null), day]);
const optionalTime = z
  .string()
  .trim()
  .refine((v) => v === "" || /^([01]\d|2[0-3]):[0-5]\d(:\d{2})?$/.test(v), "Heure invalide")
  .transform((v) => v || null);
const money = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s€]/g, "").replace(",", "."))
  .refine((v) => /^\d+(\.\d{1,2})?$/.test(v) && Number(v) <= 9_999_999, "Un montant, ex. 590")
  .transform(Number);
const phone = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\+?[\d\s().-]{6,30}$/.test(v), "Numéro de téléphone invalide")
  .transform((v) => v || null);
const email = z.union([z.literal("").transform(() => null), emailSchema]);

const companySchema = z.object({
  name: required(160, "Le nom est obligatoire"),
  contact_name: optional(120),
  contact_role: optional(120),
  phone,
  email,
  city: optional(120),
  address: optional(300),
  sector: optional(120),
  headcount: optional(60),
});

type Db = Awaited<ReturnType<typeof createClient>>;

/** Champs d'un formulaire, les absents devenant une chaîne vide. */
function read(formData: FormData, keys: readonly string[]) {
  return Object.fromEntries(keys.map((k) => [k, String(formData.get(k) ?? "")]));
}

function refresh() {
  revalidatePath("/admin", "layout");
}

function unexpected(step: string, message?: string): FormState {
  console.error(`[crm] ${step}`, message);
  return formError(UNEXPECTED_ERROR);
}

function nextColumns(next: NextAction | null) {
  return {
    next_label: next?.label ?? null,
    next_on: next?.on ?? null,
    next_at: next?.at ?? null,
  };
}

function withKnownSector<T extends { sector: string | null }>(company: T, sectors: string[]): T {
  return { ...company, sector: company.sector && knownSpelling(company.sector, sectors) };
}

async function loadDeal(db: Db, formData: FormData) {
  const id = uuidSchema.safeParse(formData.get("deal_id"));
  if (!id.success) return null;
  const { data } = await db
    .from("crm_deals")
    .select("id, company_id, portfolio, stage, status, followups, next_label, next_on, next_at")
    .eq("id", id.data)
    .maybeSingle();
  return data;
}

export async function createDeal(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const portfolio = z.enum(PORTFOLIO_KEYS).safeParse(formData.get("portfolio"));
  const parsed = companySchema.safeParse(read(formData, Object.keys(companySchema.shape)));
  if (!portfolio.success) return formError(INVALID);
  const [choices, sectors] = await Promise.all([listFieldChoices(), listSectors()]);
  const { details, errors } = parseDetails(
    portfolio.data,
    (key) => String(formData.get(key) ?? ""),
    choices[portfolio.data],
  );
  if (!parsed.success || Object.keys(errors).length) {
    return formError(CHECK, {
      ...errors,
      ...(parsed.success ? {} : fieldErrors(parsed.error)),
    });
  }
  const db = await createClient();
  const result = await openDeal(
    db,
    portfolio.data,
    withKnownSector(parsed.data, sectors),
    "ajout",
    details,
  );
  if ("error" in result) return unexpected("ajout", result.error);
  refresh();
  redirect(`/admin/fiches/${result.id}${result.created ? "" : "?deja=1"}`);
}

/** Suit une entreprise déjà connue dans une autre activité. */
export async function addToPortfolio(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const portfolio = z.enum(PORTFOLIO_KEYS).safeParse(formData.get("portfolio"));
  const db = await createClient();
  const deal = await loadDeal(db, formData);
  if (!portfolio.success || !deal) return formError(INVALID);
  const { data: company } = await db
    .from("crm_companies")
    .select("name")
    .eq("id", deal.company_id)
    .single();
  if (!company) return formError(INVALID);
  const result = await openDeal(db, portfolio.data, { name: company.name }, "autre activité");
  if ("error" in result) return unexpected("autre activité", result.error);
  refresh();
  redirect(`/admin/fiches/${result.id}`);
}

/** Ajoute d'un coup une liste collée (une entreprise par ligne). */
export async function pasteDeals(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const portfolio = z.enum(PORTFOLIO_KEYS).safeParse(formData.get("portfolio"));
  const text = z.string().max(40_000).safeParse(formData.get("list"));
  if (!portfolio.success || !text.success) return formError(INVALID);
  const sector = optional(120).safeParse(formData.get("sector") ?? "");
  if (!sector.success) return formError(CHECK, { sector: "120 caractères maximum" });
  const known = withKnownSector({ sector: sector.data }, await listSectors());
  const rows = parsePastedList(text.data);
  if (!rows.length) {
    return formError(CHECK, { list: "Collez au moins une ligne avec un nom d'entreprise." });
  }
  const db = await createClient();
  let added = 0;
  for (const row of rows) {
    const result = await openDeal(
      db,
      portfolio.data,
      {
        name: row.name,
        contact_name: row.contact,
        phone: row.phone,
        email: row.email,
        city: row.city,
        sector: known.sector,
      },
      "liste",
    );
    if ("error" in result) {
      refresh();
      console.error("[crm] liste collée", result.error);
      return formError(
        `${added} fiche${added > 1 ? "s" : ""} ajoutée${added > 1 ? "s" : ""}, puis une erreur sur « ${row.name} ». Vous pouvez recoller la liste : rien ne sera ajouté deux fois.`,
      );
    }
    if (result.created) added += 1;
  }
  refresh();
  redirect(`/admin/portefeuilles/${portfolio.data}?ajoutes=${added}`);
}

/** Note un appel : résultat, prochaine date, note facultative. */
export async function logCall(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const parsed = z
    .object({
      outcome: z.enum(["sans_reponse", "a_rappeler", "rendez_vous", "pas_interesse"]),
      on: optionalDay,
      at: optionalTime,
      note: optional(4000),
    })
    .safeParse(read(formData, ["outcome", "on", "at", "note"]));
  if (!parsed.success) return formError(CHECK, fieldErrors(parsed.error));
  const db = await createClient();
  const deal = await loadDeal(db, formData);
  if (!deal) return formError(INVALID);

  const date = now();
  const after = afterCall(deal, parsed.data.outcome, parisDay(date), parsed.data);
  const { error } = await db
    .from("crm_deals")
    .update({
      stage: after.stage,
      status: after.status,
      followups: Math.min(after.followups, 50),
      last_contact_at: date.toISOString(),
      ...(after.status === "perdu"
        ? { closed_at: date.toISOString() }
        : after.status === "en_cours"
          ? { closed_at: null }
          : {}),
      ...nextColumns(after.next),
    })
    .eq("id", deal.id);
  if (error) return unexpected("appel", error.message);
  await addEvent(db, deal.id, "appel", after.summary);
  if (after.stage !== deal.stage) {
    await addEvent(db, deal.id, "etape", `Étape : ${stageLabel(deal.portfolio, after.stage)}`);
  }
  if (parsed.data.note) await addEvent(db, deal.id, "note", parsed.data.note);
  refresh();
  redirect(formData.get("retour") === "fiche" ? `/admin/fiches/${deal.id}` : "/admin");
}

/** Change l'étape d'un dossier, ou le classe en « perdu ». */
/** Heure de rappel annoncée au client, notée sur la fiche avec le script. */
async function promisedTime(db: Db, dealId: string): Promise<string | undefined> {
  const { data } = await db.from("crm_deals").select("details").eq("id", dealId).single();
  const time = (data?.details as Record<string, unknown> | undefined)?.heure_rappel;
  return typeof time === "string" && time ? time : undefined;
}

export async function setDealStage(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const db = await createClient();
  const deal = await loadDeal(db, formData);
  const stage = String(formData.get("stage") ?? "");
  if (!deal) return formError(INVALID);

  if (stage === "perdu") {
    const { error } = await db
      .from("crm_deals")
      .update({ status: "perdu", closed_at: now().toISOString(), ...nextColumns(null) })
      .eq("id", deal.id);
    if (error) return unexpected("perdu", error.message);
    await addEvent(db, deal.id, "etape", "Classé dans les perdus");
    refresh();
    return formSuccess("Classé dans les perdus");
  }
  if (stageIndex(deal.portfolio, stage) < 0) return formError(INVALID);

  const date = now();
  const today = parisDay(date);
  const next =
    deal.portfolio === "sites" && stage === "maquette"
      ? mockupCall(date, await promisedTime(db, deal.id))
      : nextForStage(deal.portfolio, stage, today);
  // Un dossier perdu ou rangé qui reprend a besoin d'une prochaine action.
  const restarted = deal.status !== "en_cours";
  const planned =
    next ?? (restarted ? { label: "À contacter", on: toWeekday(today), at: null } : null);
  const { error } = await db
    .from("crm_deals")
    .update({
      stage,
      status: "en_cours",
      followups: 0,
      closed_at: null,
      ...(planned ? nextColumns(planned) : {}),
    })
    .eq("id", deal.id);
  if (error) return unexpected("étape", error.message);
  const label = stageLabel(deal.portfolio, stage);
  await addEvent(db, deal.id, "etape", `Étape : ${label}`);
  refresh();
  return formSuccess(`Étape : ${label}`);
}

/** Range un dossier livré dans le fichier clients, avec une date pour reprendre contact. */
export async function closeAsClient(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const months = z.enum(["3", "6", "12"]).safeParse(formData.get("months"));
  const db = await createClient();
  const deal = await loadDeal(db, formData);
  if (!deal || !months.success) return formError(INVALID);
  const date = now();
  const today = parisDay(date);
  const on = toWeekday(addMonths(today, Number(months.data)));
  const { error } = await db
    .from("crm_deals")
    .update({
      status: "client",
      followups: 0,
      closed_at: date.toISOString(),
      ...nextColumns({ label: "Prendre des nouvelles", on, at: null }),
    })
    .eq("id", deal.id);
  if (error) return unexpected("fichier clients", error.message);
  await addEvent(db, deal.id, "etape", "Rangé dans le fichier clients");
  refresh();
  return formSuccess(`Rangé dans les clients. À recontacter le ${formatDay(on, today)}`);
}

/** Change la prochaine action (intitulé, jour, heure). */
export async function setNextAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const parsed = z
    .object({ label: required(160, "Dites quoi faire"), on: day, at: optionalTime })
    .safeParse(read(formData, ["label", "on", "at"]));
  if (!parsed.success) return formError(CHECK, fieldErrors(parsed.error));
  const db = await createClient();
  const deal = await loadDeal(db, formData);
  if (!deal || deal.status === "perdu") return formError(INVALID);
  const { error } = await db.from("crm_deals").update(nextColumns(parsed.data)).eq("id", deal.id);
  if (error) return unexpected("prochaine action", error.message);
  refresh();
  return formSuccess("Prochaine action enregistrée");
}

export async function addNote(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const content = required(4000, "Écrivez votre note").safeParse(formData.get("content"));
  if (!content.success) return formError(CHECK, { content: "Écrivez votre note" });
  const db = await createClient();
  const deal = await loadDeal(db, formData);
  if (!deal) return formError(INVALID);
  const { error } = await db
    .from("crm_events")
    .insert({ deal_id: deal.id, kind: "note", content: content.data });
  if (error) return unexpected("note", error.message);
  refresh();
  return formSuccess("Note ajoutée");
}

export async function addTask(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const parsed = z
    .object({ title: required(200, "Écrivez la tâche"), due_on: day })
    .safeParse(read(formData, ["title", "due_on"]));
  if (!parsed.success) return formError(CHECK, fieldErrors(parsed.error));
  const db = await createClient();
  const deal = await loadDeal(db, formData);
  if (!deal) return formError(INVALID);
  const { error } = await db.from("crm_tasks").insert({ deal_id: deal.id, ...parsed.data });
  if (error) return unexpected("tâche", error.message);
  refresh();
  return formSuccess("Tâche ajoutée");
}

export async function toggleTask(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const id = uuidSchema.safeParse(formData.get("id"));
  if (!id.success) return formError(INVALID);
  const done = formData.get("done") === "1";
  const db = await createClient();
  const { error } = await db
    .from("crm_tasks")
    .update({ done_at: done ? now().toISOString() : null })
    .eq("id", id.data);
  if (error) return unexpected("tâche faite", error.message);
  refresh();
  return formSuccess(done ? "Tâche faite" : "Tâche remise à faire");
}

/** Tables dont un élément se supprime depuis la fiche. */
const DELETABLE = {
  task: "crm_tasks",
  option: "crm_options",
  quote: "crm_quotes",
} as const;

export async function deleteCrmItem(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const id = uuidSchema.safeParse(formData.get("id"));
  const kind = z.enum(["note", "task", "option", "quote"]).safeParse(formData.get("kind"));
  if (!id.success || !kind.success) return formError(INVALID);
  const db = await createClient();
  // L'historique (appels, étapes, devis) reste : seules les notes s'effacent.
  const { error } =
    kind.data === "note"
      ? await db.from("crm_events").delete().eq("id", id.data).eq("kind", "note")
      : await db.from(DELETABLE[kind.data]).delete().eq("id", id.data);
  if (error) return unexpected("suppression", error.message);
  refresh();
  return formSuccess("Supprimé");
}

export async function updateCompany(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const parsed = companySchema.safeParse(read(formData, Object.keys(companySchema.shape)));
  if (!parsed.success) return formError(CHECK, fieldErrors(parsed.error));
  const db = await createClient();
  const deal = await loadDeal(db, formData);
  if (!deal) return formError(INVALID);
  const { error } = await db
    .from("crm_companies")
    .update(withKnownSector(parsed.data, await listSectors()))
    .eq("id", deal.company_id);
  if (error) return unexpected("coordonnées", error.message);
  refresh();
  return formSuccess("Coordonnées enregistrées");
}

/** Informations propres à l'activité : seuls les champs du portefeuille sont acceptés. */
export async function updateDetails(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const db = await createClient();
  const deal = await loadDeal(db, formData);
  if (!deal) return formError(INVALID);
  const { details, errors } = parseDetails(
    deal.portfolio,
    (key) => String(formData.get(key) ?? ""),
    (await listFieldChoices())[deal.portfolio],
  );
  if (Object.keys(errors).length) return formError(CHECK, errors);
  // Les points cochés vivent au même endroit : on les garde.
  const { data: current, error: readError } = await db
    .from("crm_deals")
    .select("details")
    .eq("id", deal.id)
    .single();
  if (readError) return unexpected("informations", readError.message);
  const points = readChecks(current.details);
  const { error } = await db
    .from("crm_deals")
    .update({ details: Object.keys(points).length ? { ...details, points } : details })
    .eq("id", deal.id);
  if (error) return unexpected("informations", error.message);
  refresh();
  return formSuccess("Informations enregistrées");
}

/** Note l'heure de rappel choisie avant l'appel ; vide = effacée. */
export async function saveCallbackTime(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const time = z
    .string()
    .regex(/^$|^([01]\d|2[0-3]):[0-5]\d$/)
    .safeParse(formData.get("heure"));
  if (!time.success) return formError("Une heure, ex. 14:30");
  const db = await createClient();
  const deal = await loadDeal(db, formData);
  if (!deal || deal.portfolio !== "sites") return formError(INVALID);
  const { data: current, error: readError } = await db
    .from("crm_deals")
    .select("details")
    .eq("id", deal.id)
    .single();
  if (readError) return unexpected("lecture de l'heure", readError.message);
  const details = { ...(current.details as Record<string, Json>) };
  if (time.data) details.heure_rappel = time.data;
  else delete details.heure_rappel;
  const { error } = await db.from("crm_deals").update({ details }).eq("id", deal.id);
  if (error) return unexpected("heure de rappel", error.message);
  refresh();
  return formSuccess("Heure enregistrée");
}

/** Coche un point de la liste d'appel, avec la réponse notée à côté. */
export async function saveCheck(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const answer = z.string().trim().max(300).safeParse(formData.get("answer"));
  if (!answer.success) return formError("300 caractères maximum");
  const db = await createClient();
  const deal = await loadDeal(db, formData);
  const key = String(formData.get("key") ?? "");
  if (!deal || !isCheckKey(deal.portfolio, key)) return formError(INVALID);
  const { data: current, error: readError } = await db
    .from("crm_deals")
    .select("details")
    .eq("id", deal.id)
    .single();
  if (readError) return unexpected("lecture des points", readError.message);
  const points = {
    ...readChecks(current.details),
    [key]: { done: formData.get("done") === "1", answer: answer.data },
  };
  const { error } = await db
    .from("crm_deals")
    .update({ details: { ...(current.details as Record<string, Json>), points } })
    .eq("id", deal.id);
  if (error) return unexpected("point coché", error.message);
  refresh();
  return formSuccess("Enregistré");
}

/** Piste d'amélioration proposée après un audit. */
export async function addOption(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const parsed = z
    .object({
      title: required(160, "Nommez la piste"),
      price: money,
      days: z
        .string()
        .trim()
        .transform((v) => v.replace(",", "."))
        .refine((v) => v === "" || (/^\d+(\.\d)?$/.test(v) && Number(v) <= 999), "Ex. 3,5")
        .transform((v) => (v === "" ? null : Number(v))),
      gain: optional(200),
    })
    .safeParse(read(formData, ["title", "price", "days", "gain"]));
  if (!parsed.success) return formError(CHECK, fieldErrors(parsed.error));
  const db = await createClient();
  const deal = await loadDeal(db, formData);
  if (!deal || deal.portfolio !== "ia") return formError(INVALID);
  const { error } = await db.from("crm_options").insert({ deal_id: deal.id, ...parsed.data });
  if (error) return unexpected("piste", error.message);
  refresh();
  return formSuccess("Piste ajoutée");
}

export async function toggleOption(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const id = uuidSchema.safeParse(formData.get("id"));
  if (!id.success) return formError(INVALID);
  const chosen = formData.get("chosen") === "1";
  const db = await createClient();
  const { error } = await db.from("crm_options").update({ chosen }).eq("id", id.data);
  if (error) return unexpected("piste choisie", error.message);
  refresh();
  return formSuccess(chosen ? "Piste choisie" : "Piste retirée du choix");
}

/** Un devis fait dans Indy vient d'être envoyé : on le suit et on programme sa relance. */
export async function addQuote(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const parsed = z
    .object({ label: required(160, "Nommez le devis"), amount: money, sent_on: day })
    .safeParse(read(formData, ["label", "amount", "sent_on"]));
  if (!parsed.success) return formError(CHECK, fieldErrors(parsed.error));
  const db = await createClient();
  const deal = await loadDeal(db, formData);
  if (!deal) return formError(INVALID);
  const { error } = await db.from("crm_quotes").insert({ deal_id: deal.id, ...parsed.data });
  if (error) return unexpected("devis", error.message);
  const next = quoteFollowup(parsed.data.sent_on, parisDay(now()));
  const { error: nextError } = await db
    .from("crm_deals")
    .update({ status: "en_cours", closed_at: null, ...nextColumns(next) })
    .eq("id", deal.id);
  if (nextError) return unexpected("relance du devis", nextError.message);
  await addEvent(
    db,
    deal.id,
    "devis",
    `Devis envoyé : ${parsed.data.label}, ${formatEuros(parsed.data.amount)} HT`,
  );
  refresh();
  return formSuccess("Devis suivi, relance programmée");
}

/** Réponse à un devis : accepté (le dossier avance) ou refusé. */
export async function answerQuote(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const id = uuidSchema.safeParse(formData.get("id"));
  const status = z.enum(["accepte", "refuse"]).safeParse(formData.get("status"));
  if (!id.success || !status.success) return formError(INVALID);
  const db = await createClient();
  const deal = await loadDeal(db, formData);
  if (!deal) return formError(INVALID);
  const date = now();
  const { data: quote, error } = await db
    .from("crm_quotes")
    .update({ status: status.data, answered_at: date.toISOString() })
    .eq("id", id.data)
    .eq("deal_id", deal.id)
    .eq("status", "envoye")
    .select("label")
    .maybeSingle();
  if (error) return unexpected("réponse au devis", error.message);
  if (!quote) return formError("Ce devis a déjà une réponse.");

  const today = parisDay(date);
  const tomorrow = toWeekday(addDays(today, 1));
  if (status.data === "accepte") {
    const stage = stageAfterAcceptedQuote(deal.portfolio, deal.stage);
    const next = (stage ? nextForStage(deal.portfolio, stage, today) : null) ?? {
      label: "Organiser la suite",
      on: tomorrow,
      at: null,
    };
    const { error: dealError } = await db
      .from("crm_deals")
      .update({ ...(stage ? { stage } : {}), followups: 0, ...nextColumns(next) })
      .eq("id", deal.id);
    if (dealError) return unexpected("suite du devis", dealError.message);
    await addEvent(db, deal.id, "devis", `Devis accepté : ${quote.label}`);
    if (stage) await addEvent(db, deal.id, "etape", `Étape : ${stageLabel(deal.portfolio, stage)}`);
    refresh();
    return formSuccess("Devis accepté, bravo !");
  }
  const { error: dealError } = await db
    .from("crm_deals")
    .update(nextColumns({ label: "Comprendre le refus du devis", on: tomorrow, at: null }))
    .eq("id", deal.id);
  if (dealError) return unexpected("refus du devis", dealError.message);
  await addEvent(db, deal.id, "devis", `Devis refusé : ${quote.label}`);
  refresh();
  return formSuccess("Devis refusé, à rappeler demain");
}

/** Rattache un audit déjà fait à la fiche du client. */
export async function linkAudit(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const id = uuidSchema.safeParse(formData.get("audit_id"));
  if (!id.success) return formError("Choisissez un audit.");
  const db = await createClient();
  const deal = await loadDeal(db, formData);
  if (!deal || deal.portfolio !== "ia") return formError(INVALID);
  const { error } = await db
    .from("field_audits")
    .update({ deal_id: deal.id })
    .eq("id", id.data)
    .is("deal_id", null);
  if (error) return unexpected("rattachement de l'audit", error.message);
  refresh();
  return formSuccess("Audit rattaché à la fiche");
}

/**
 * Supprime une fiche et son suivi (droit à l'effacement). L'entreprise disparaît aussi si elle
 * n'est suivie dans aucune autre activité ; les audits terrain sont conservés.
 */
export async function deleteDeal(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireSuperAdmin();
  const db = await createClient();
  const deal = await loadDeal(db, formData);
  if (!deal) return formError(INVALID);
  const { count, error: countError } = await db
    .from("crm_deals")
    .select("id", { count: "exact", head: true })
    .eq("company_id", deal.company_id);
  if (countError) return unexpected("comptage des fiches", countError.message);
  const { error } =
    (count ?? 0) > 1
      ? await db.from("crm_deals").delete().eq("id", deal.id)
      : await db.from("crm_companies").delete().eq("id", deal.company_id);
  if (error) return unexpected("suppression de la fiche", error.message);
  await audit({
    action: "crm_deal.deleted",
    actorUserId: user.id,
    targetType: "crm_deal",
    targetId: deal.id,
    details: { portefeuille: PORTFOLIOS[deal.portfolio].label },
  });
  refresh();
  redirect(`/admin/portefeuilles/${deal.portfolio}`);
}
