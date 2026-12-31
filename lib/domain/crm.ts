/**
 * CRM de Première Ligne : portefeuilles, étapes, relances et liste du jour.
 * Fonctions pures, sans accès à la base. Les dates sont des jours « AAAA-MM-JJ » (heure de Paris).
 */

export const PORTFOLIO_KEYS = ["formation", "ia", "sites", "caleido", "ouvre_moi"] as const;
export type PortfolioKey = (typeof PORTFOLIO_KEYS)[number];
export type DealStatus = "en_cours" | "client" | "perdu";
export type QuoteStatus = "envoye" | "accepte" | "refuse";
export type CallOutcome = "sans_reponse" | "a_rappeler" | "rendez_vous" | "pas_interesse";

export type Stage = { key: string; label: string };
export type DetailField = {
  key: string;
  label: string;
  hint?: string;
  kind?: "number" | "url" | "time";
  /** Connu seulement plus tard : absent du formulaire d'ajout. */
  later?: boolean;
  /** Menu déroulant avec ce qui existe déjà dans le portefeuille, ou une nouvelle valeur. */
  choice?: boolean;
};
/** Valeurs déjà utilisées, par champ à menu déroulant. */
export type FieldChoices = Partial<Record<PortfolioKey, Record<string, string[]>>>;

export type Checklist = {
  title: string;
  /** Étapes pendant lesquelles cette liste s'affiche d'office. */
  stages: readonly string[];
  items: readonly { key: string; label: string }[];
};
export type CheckAnswers = Record<string, { done: boolean; answer: string }>;

export type Portfolio = {
  key: PortfolioKey;
  label: string;
  /** Nom court, pour les filtres. */
  short: string;
  /** Une personne suivie dans ce portefeuille, au singulier et au pluriel. */
  noun: [string, string];
  stages: readonly Stage[];
  /** Étape atteinte quand un rendez-vous est pris (si le dossier est moins avancé). */
  meetingStage: string;
  /** Jours entre un appel sans réponse et le suivant : 1re relance, 2e, 3e… */
  cadence: readonly number[];
  fields: readonly DetailField[];
  /** Offre et prix proposés par défaut dans un devis. */
  offer: { label: string; price: number } | null;
  /** Titre du bloc d'informations de la fiche. */
  detailsTitle: string;
  /** Points à ne pas oublier, moment par moment. */
  checklists?: readonly Checklist[];
};

const stages = (...pairs: [string, string][]): Stage[] =>
  pairs.map(([key, label]) => ({ key, label }));

const ZONE: DetailField = {
  key: "zone",
  label: "Zone",
  hint: "Ex. Bordeaux ou Royan",
  choice: true,
};
const PRIORITY: DetailField = {
  key: "priorite",
  label: "Priorité",
  hint: "1 = à appeler en premier",
  kind: "number",
};
const GOOGLE: DetailField[] = [
  { key: "avis_google", label: "Nombre d'avis Google", kind: "number" },
  { key: "note_google", label: "Note Google", hint: "Sur 5", kind: "number" },
];
const GOOD_TO_KNOW: DetailField = { key: "a_savoir", label: "À savoir" };

export const PORTFOLIOS: Record<PortfolioKey, Portfolio> = {
  formation: {
    key: "formation",
    label: "Formation",
    short: "Formation",
    noun: ["prospect", "prospects"],
    stages: stages(
      ["a_appeler", "À appeler"],
      ["contacte", "Contacté"],
      ["rendez_vous", "Rendez-vous"],
      ["journee", "Journée Première Ligne"],
      ["proposition", "Proposition"],
      ["client", "Client"],
      ["bilan", "Bilan à 1 mois"],
    ),
    meetingStage: "rendez_vous",
    cadence: [3, 4, 7],
    fields: [
      { key: "type", label: "Type", hint: "Ex. concession", choice: true },
      { key: "marques", label: "Marques" },
      { key: "groupe", label: "Groupe", choice: true },
      { key: "managers", label: "Managers", kind: "number" },
      { key: "vendeurs", label: "Vendeurs", kind: "number" },
      { key: "offre", label: "Offre visée", hint: "Ex. managers formateurs" },
      {
        key: "score_dirigeant",
        later: true,
        label: "Test du guide : dirigeant",
        hint: "Sur 20",
        kind: "number",
      },
      {
        key: "score_manager",
        later: true,
        label: "Test du guide : manager",
        hint: "Sur 20",
        kind: "number",
      },
      {
        key: "score_vendeur",
        later: true,
        label: "Test du guide : vendeur",
        hint: "Sur 20",
        kind: "number",
      },
      ZONE,
      PRIORITY,
      ...GOOGLE,
      GOOD_TO_KNOW,
    ],
    offer: { label: "Journée Première Ligne", price: 590 },
    detailsTitle: "L'entreprise",
    checklists: [
      {
        title: "Premier appel",
        stages: ["a_appeler", "contacte"],
        items: [
          { key: "decideur", label: "Je parle à celui qui décide de la formation des vendeurs" },
          { key: "equipe", label: "Combien de managers et de vendeurs" },
          { key: "qui_forme", label: "Qui forme les vendeurs aujourd'hui, à quel rythme" },
          { key: "gene", label: "Ce qui le gêne le plus dans ses ventes en ce moment" },
          { key: "rendez_vous", label: "Rendez-vous sur place, date et heure" },
        ],
      },
      {
        title: "Rendez-vous",
        stages: ["rendez_vous", "journee", "proposition"],
        items: [
          { key: "ecart", label: "Écart entre son meilleur vendeur et les autres" },
          {
            key: "terrain",
            label: "Temps que ses managers passent sur le terrain avec les vendeurs",
          },
          { key: "essais", label: "Ce qu'il a déjà essayé, pourquoi ça n'a pas tenu" },
          { key: "resultat", label: "Le résultat qu'il veut voir, et le chiffre pour le mesurer" },
          { key: "budget", label: "Qui d'autre décide, budget, date de démarrage" },
          { key: "suite", label: "Prochaine étape fixée : la Journée Première Ligne" },
        ],
      },
      {
        title: "S'il dit oui",
        stages: ["client", "bilan"],
        items: [
          { key: "organisation", label: "Dates, lieu, managers et vendeurs présents" },
          {
            key: "equipes_prevenues",
            label: "Les équipes sont prévenues, et savent pourquoi je viens",
          },
          { key: "chiffres_depart", label: "Chiffres de départ, pour comparer au bilan" },
          { key: "bilan", label: "Date du bilan à 1 mois" },
        ],
      },
    ],
  },
  ia: {
    key: "ia",
    label: "Solutions IA",
    short: "IA",
    noun: ["prospect", "prospects"],
    stages: stages(
      ["a_appeler", "À appeler"],
      ["contacte", "Contacté"],
      ["rendez_vous", "Rendez-vous"],
      ["audit", "Audit"],
      ["pistes", "Pistes proposées"],
      ["conception", "Conception"],
      ["installee", "Installée"],
      ["suivi", "Suivi du gain"],
    ),
    meetingStage: "rendez_vous",
    cadence: [3, 4, 7],
    fields: [
      { key: "besoin", label: "Problème repéré", hint: "Ex. les devis refaits à la main" },
      { key: "gain_prevu", later: true, label: "Gain prévu", hint: "Ex. 6 h par semaine" },
      { key: "gain_reel", later: true, label: "Gain réel", hint: "Mesuré au point de suivi" },
    ],
    offer: { label: "Journée d'audit", price: 1200 },
    detailsTitle: "Le besoin et le gain",
    checklists: [
      {
        title: "Premier appel",
        stages: ["a_appeler", "contacte"],
        items: [
          { key: "tache", label: "La tâche qui prend le plus de temps, à lui ou à son équipe" },
          { key: "temps", label: "Combien de temps par semaine, pour combien de personnes" },
          {
            key: "clients",
            label: "Ce que ses clients lui reprochent ou attendent trop longtemps",
          },
          { key: "rendez_vous", label: "Rendez-vous, date et heure" },
        ],
      },
      {
        title: "Rendez-vous",
        stages: ["rendez_vous"],
        items: [
          { key: "methode", label: "Il me montre comment il fait aujourd'hui, étape par étape" },
          { key: "cout", label: "Ce que ça lui coûte : temps, erreurs, ventes perdues" },
          { key: "logiciels", label: "Logiciels utilisés" },
          {
            key: "audit_explique",
            label: "Je lui ai expliqué l'audit : 1 200 €, déduits s'il lance un projet",
          },
          { key: "decision", label: "Qui décide, et date de l'audit" },
        ],
      },
      {
        title: "Avant l'audit",
        stages: ["audit"],
        items: [
          { key: "perimetre", label: "Quelle partie de l'activité j'observe" },
          { key: "personnes", label: "Les personnes que je vais suivre sont prévenues" },
          { key: "accord_photos", label: "Accord pour les photos et les documents" },
          { key: "donnees", label: "Données sensibles à protéger : clients, salariés, santé" },
        ],
      },
    ],
  },
  sites: {
    key: "sites",
    label: "Sites internet",
    short: "Sites",
    noun: ["prospect", "prospects"],
    stages: stages(
      ["a_appeler", "À appeler"],
      ["maquette", "Maquette envoyée"],
      ["vendu", "Vendu"],
      ["en_ligne", "En ligne"],
    ),
    meetingStage: "maquette",
    cadence: [2, 5],
    fields: [
      { key: "constat", label: "Constat", hint: "Ce qui ne va pas sur son site actuel" },
      { key: "site_actuel", label: "Site actuel", hint: "Adresse, ou « aucun »" },
      { key: "maquette", label: "Maquette", hint: "Lien vers la maquette", kind: "url" },
      {
        key: "site_final",
        later: true,
        label: "Site livré",
        hint: "Adresse du site en ligne",
        kind: "url",
      },
      ZONE,
      PRIORITY,
      ...GOOGLE,
      {
        key: "phrase_3",
        label: "Script : sa phrase 3",
        hint: "Ce que vous avez constaté. Vide = celle du script",
      },
      {
        key: "phrase_4",
        label: "Script : sa phrase 4",
        hint: "Celle qui annonce la maquette. Vide = celle du script",
      },
      {
        key: "version_2",
        label: "Deuxième version : la présenter",
        hint: "Remplie, la partie « deux versions » du script s'affiche",
      },
      { key: "heure_rappel", later: true, label: "Heure du rappel", kind: "time" },
    ],
    offer: { label: "Site internet", price: 490 },
    detailsTitle: "Le site",
    // Les clés sont enregistrées dans les fiches : changer un libellé est libre, pas une clé.
    checklists: [
      {
        title: "Premier appel",
        stages: ["a_appeler"],
        items: [
          { key: "gerant", label: "Je parle bien au patron" },
          { key: "constat", label: "Je lui ai dit ce que j'ai constaté" },
          { key: "maquette", label: "Je lui ai dit que son site est déjà fait" },
          { key: "rappel", label: "Heure du rappel annoncée, il est d'accord" },
          { key: "envoi", label: "Son portable, pour le SMS" },
        ],
      },
      {
        title: "Rappel après la maquette",
        stages: ["maquette"],
        items: [
          { key: "regarde", label: "Il a regardé son site" },
          { key: "avis", label: "Ce qu'il veut changer" },
          { key: "prix", label: "Prix annoncé, une seule fois" },
          { key: "hesitation", label: "S'il hésite : le prix, ou quelque chose dans le site" },
          { key: "decideur", label: "S'il en parle à quelqu'un : à qui, et quand je rappelle" },
          { key: "accord", label: "Son accord, ou son non" },
          { key: "trois_photos", label: "Trois photos de son travail demandées pour ce soir" },
          { key: "site_actuel", label: "S'il a déjà un site : qui s'en occupe, combien il paie" },
        ],
      },
      {
        title: "S'il dit oui : ce qu'il me faut",
        stages: ["vendu", "en_ligne"],
        items: [
          { key: "services", label: "Services à mettre en avant et prix de départ" },
          { key: "pratique", label: "Communes, horaires, délai pour un devis" },
          { key: "email", label: "Email qui recevra les demandes" },
          { key: "photos", label: "Logo, photos de chantiers et de l'équipe" },
          { key: "avis_clients", label: "Trois avis clients qu'on peut citer" },
          { key: "domaine", label: "Nom de domaine : en a-t-il un, a-t-il les accès" },
          { key: "legal", label: "SIRET, assurance, médiateur de la consommation" },
        ],
      },
    ],
  },
  caleido: {
    key: "caleido",
    label: "Caleido",
    short: "Caleido",
    noun: ["partenaire", "partenaires"],
    stages: stages(
      ["repere", "Repéré"],
      ["contacte", "Contacté"],
      ["discussion", "Discussion"],
      ["accord", "Accord"],
      ["actif", "Actif"],
    ),
    meetingStage: "discussion",
    cadence: [3, 7],
    fields: [
      { key: "type", label: "Type de partenaire", hint: "Ex. grossiste coiffure", choice: true },
      { key: "interet", label: "Pourquoi ça colle" },
      { key: "site", label: "Site", kind: "url" },
      { key: "salons_suivis", label: "Salons suivis", kind: "number" },
      { key: "commission", later: true, label: "Commission" },
      { key: "salons_apportes", later: true, label: "Salons apportés", kind: "number" },
      { key: "secteur", label: "Secteur couvert" },
      PRIORITY,
      GOOD_TO_KNOW,
    ],
    offer: null,
    detailsTitle: "Le partenaire",
    checklists: [
      {
        title: "Premier contact",
        stages: ["repere", "contacte"],
        items: [
          { key: "salons", label: "Combien de salons il suit, de quel type" },
          { key: "appels_manques", label: "Ses clients se plaignent-ils des appels manqués" },
          { key: "offre_actuelle", label: "Ce qu'il leur vend déjà, s'il y a un concurrent" },
          { key: "demo", label: "Démo de Léa, date et heure" },
        ],
      },
      {
        title: "Discussion",
        stages: ["discussion", "accord"],
        items: [
          { key: "role", label: "Son rôle : il donne des contacts, ou il vend lui-même" },
          { key: "commission", label: "Commission, et quand elle est payée" },
          { key: "installation", label: "Qui installe et qui répond aux salons" },
          { key: "premier_salon", label: "Un premier salon pour tester, avec une date" },
        ],
      },
    ],
  },
  ouvre_moi: {
    key: "ouvre_moi",
    label: "Ouvre-Moi",
    short: "Ouvre-Moi",
    noun: ["collab", "collabs"],
    stages: stages(
      ["repere", "Repéré"],
      ["contacte", "Contacté"],
      ["interesse", "Intéressé"],
      ["publiee", "Publiée"],
    ),
    meetingStage: "interesse",
    cadence: [3, 7],
    fields: [
      { key: "compte", label: "Compte", hint: "Ex. @nom, Instagram" },
      { key: "type", label: "Type", hint: "Ex. couple voyage", choice: true },
      { key: "interet", label: "Pourquoi ça colle" },
      { key: "abonnes", label: "Abonnés", hint: "Ex. 12 000" },
      { key: "contrepartie", label: "Ce que vous offrez", hint: "Ex. un parcours offert" },
      { key: "publication", later: true, label: "Publication", hint: "Lien du post", kind: "url" },
      { key: "ventes", later: true, label: "Ventes apportées", kind: "number" },
      PRIORITY,
      GOOD_TO_KNOW,
    ],
    offer: null,
    detailsTitle: "La collab",
    checklists: [
      {
        title: "Premier message",
        stages: ["repere", "contacte"],
        items: [
          { key: "public", label: "Son public : des couples, en France, quel âge" },
          { key: "vues", label: "Vues moyennes de ses dernières vidéos" },
          { key: "demande", label: "Ce qu'il ou elle demande : parcours offert, argent, les deux" },
          { key: "essai", label: "Envie de tester l'appli avec son partenaire" },
        ],
      },
      {
        title: "Accord",
        stages: ["interesse", "publiee"],
        items: [
          { key: "format", label: "Format, nombre de publications et date" },
          { key: "mention", label: "Mention « collaboration commerciale » affichée" },
          { key: "droits", label: "Droit de republier la vidéo sur mon compte" },
          { key: "code", label: "Lien ou code à son nom, pour compter les ventes" },
          { key: "paiement_ouvert", label: "Publication après l'ouverture du paiement" },
        ],
      },
    ],
  },
};

/** Prix de la journée d'audit, déduit du projet si le client lance une piste. */
export const AUDIT_DEDUCTION = 1200;
/** Jours entre l'envoi d'un devis et ses deux relances. */
export const QUOTE_FOLLOWUP_DAYS = [3, 7] as const;
/** Après la dernière relance sans réponse, on laisse souffler un mois. */
export const REST_DAYS = 30;

export function isPortfolioKey(value: unknown): value is PortfolioKey {
  return typeof value === "string" && (PORTFOLIO_KEYS as readonly string[]).includes(value);
}

export function stageIndex(portfolio: PortfolioKey, stage: string): number {
  return PORTFOLIOS[portfolio].stages.findIndex((s) => s.key === stage);
}

export function stageLabel(portfolio: PortfolioKey, stage: string): string {
  return PORTFOLIOS[portfolio].stages.find((s) => s.key === stage)?.label ?? stage;
}

export function firstStage(portfolio: PortfolioKey): string {
  return PORTFOLIOS[portfolio].stages[0]!.key;
}

/**
 * Lit les informations propres à l'activité dans un formulaire : seuls les champs du portefeuille
 * sont gardés, les vides sont ignorés.
 */
export function parseDetails(
  portfolio: PortfolioKey,
  read: (key: string) => string,
  choices: Record<string, string[]> = {},
): { details: Record<string, string>; errors: Record<string, string> } {
  const details: Record<string, string> = {};
  const errors: Record<string, string> = {};
  for (const field of PORTFOLIOS[portfolio].fields) {
    const value = read(field.key).trim();
    if (!value) continue;
    if (value.length > 300) errors[field.key] = "300 caractères maximum";
    else if (field.kind === "number" && !/^\d{1,9}([.,]\d+)?$/.test(value))
      errors[field.key] = "Un nombre";
    else if (field.kind === "url" && !safeUrl(value)) errors[field.key] = "Un lien, ex. exemple.fr";
    else if (field.kind === "time" && !/^([01]\d|2[0-3]):[0-5]\d$/.test(value))
      errors[field.key] = "Une heure, ex. 14:30";
    else details[field.key] = knownSpelling(value, choices[field.key] ?? []);
  }
  return { details, errors };
}

/** Liste à afficher d'office à une étape ; null si l'activité n'en a pas. */
export function checklistFor(portfolio: PortfolioKey, stage: string): Checklist | null {
  return PORTFOLIOS[portfolio].checklists?.find((c) => c.stages.includes(stage)) ?? null;
}

export function isCheckKey(portfolio: PortfolioKey, key: string): boolean {
  return (PORTFOLIOS[portfolio].checklists ?? []).some((c) => c.items.some((i) => i.key === key));
}

/** Réponses enregistrées dans les informations du dossier ; tout ce qui est mal formé est ignoré. */
export function readChecks(details: unknown): CheckAnswers {
  const raw =
    details && typeof details === "object" && "points" in details ? details.points : undefined;
  if (!raw || typeof raw !== "object") return {};
  const checks: CheckAnswers = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!value || typeof value !== "object") continue;
    checks[key] = {
      done: "done" in value && value.done === true,
      answer: "answer" in value && typeof value.answer === "string" ? value.answer : "",
    };
  }
  return checks;
}

// ---------------------------------------------------------------------------
// Jours
// ---------------------------------------------------------------------------

/** Jour courant à Paris, « AAAA-MM-JJ ». */
export function parisDay(date: Date): string {
  return date.toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });
}

export function addDays(day: string, days: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Un samedi ou un dimanche devient le lundi suivant : on n'appelle pas le week-end. */
export function toWeekday(day: string): string {
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  if (weekday === 6) return addDays(day, 2);
  if (weekday === 0) return addDays(day, 1);
  return day;
}

export function addMonths(day: string, months: number): string {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay))).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);
}

/** « 09:30:00 » ou « 09:30 » devient « 9 h 30 », et « 10:00 » devient « 10 h ». */
export function formatTime(time: string): string {
  const [h, m] = time.split(":");
  return m === "00" ? `${Number(h)} h` : `${Number(h)} h ${m}`;
}

/** « lundi 8 mars » (avec l'année si elle change). */
export function formatDay(day: string, today: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }),
    timeZone: "UTC",
  });
}

/** « Aujourd'hui », « Demain », « Retard 2 j » ou la date. */
export function dueLabel(day: string, time: string | null, today: string): string {
  const gap = daysBetween(today, day);
  if (gap < 0) return `Retard ${-gap} j`;
  const base = gap === 0 ? "Aujourd'hui" : gap === 1 ? "Demain" : shortDay(day, today);
  if (!time) return base;
  return gap === 0 ? `À ${formatTime(time)}` : `${base}, ${formatTime(time)}`;
}

function shortDay(day: string, today: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString("fr-FR", {
    ...(daysBetween(today, day) < 7 ? { weekday: "short" as const } : {}),
    day: "numeric",
    month: "short",
    ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }),
    timeZone: "UTC",
  });
}

// ---------------------------------------------------------------------------
// Relances
// ---------------------------------------------------------------------------

export type NextAction = { label: string; on: string; at: string | null };

/** Prochaine relance après un appel sans réponse ; `followups` = relances déjà faites. */
export function nextFollowup(
  portfolio: PortfolioKey,
  followups: number,
  today: string,
): NextAction {
  const cadence = PORTFOLIOS[portfolio].cadence;
  const gap = cadence[followups];
  if (gap === undefined) {
    return { label: "Reprendre contact", on: toWeekday(addDays(today, REST_DAYS)), at: null };
  }
  const rank = followups + 1;
  return {
    label: rank === 1 ? "1re relance" : `${rank}e relance`,
    on: toWeekday(addDays(today, gap)),
    at: null,
  };
}

export type DealState = {
  portfolio: PortfolioKey;
  stage: string;
  status: DealStatus;
  followups: number;
};

/** Ce que devient un dossier après un appel. */
export function afterCall(
  deal: DealState,
  outcome: CallOutcome,
  today: string,
  chosen: { on: string | null; at: string | null },
): DealState & { next: NextAction | null; summary: string } {
  const first = firstStage(deal.portfolio);
  // Une personne classée en « perdu » qui répond redevient une affaire en cours.
  const status: DealStatus = deal.status === "perdu" ? "en_cours" : deal.status;
  const later = (target: string) =>
    stageIndex(deal.portfolio, deal.stage) < stageIndex(deal.portfolio, target)
      ? target
      : deal.stage;

  if (outcome === "pas_interesse") {
    return { ...deal, status: "perdu", next: null, summary: "Pas intéressé" };
  }
  if (outcome === "sans_reponse") {
    const planned = nextFollowup(deal.portfolio, deal.followups, today);
    return {
      ...deal,
      status,
      followups: deal.followups + 1,
      next: chosen.on ? { ...planned, on: chosen.on, at: chosen.at } : planned,
      summary: "Appel sans réponse",
    };
  }
  if (outcome === "rendez_vous") {
    return {
      ...deal,
      status,
      stage: later(PORTFOLIOS[deal.portfolio].meetingStage),
      followups: 0,
      next: { label: "Rendez-vous", on: chosen.on ?? toWeekday(addDays(today, 1)), at: chosen.at },
      summary: "Rendez-vous pris",
    };
  }
  // À rappeler : la personne a répondu, le dossier quitte la première étape. Pour un site,
  // l'étape suivante est l'envoi de la maquette : elle se passe à la main.
  const contacted = PORTFOLIOS[deal.portfolio].stages[1]?.key;
  return {
    ...deal,
    status,
    stage: deal.stage === first && contacted === "contacte" ? contacted : deal.stage,
    followups: 0,
    next: { label: "Rappeler", on: chosen.on ?? toWeekday(addDays(today, 1)), at: chosen.at },
    summary: "A répondu, à rappeler",
  };
}

/** Date proposée quand on choisit le résultat d'un appel. */
export function suggestedDate(
  portfolio: PortfolioKey,
  outcome: CallOutcome,
  followups: number,
  today: string,
): string | null {
  if (outcome === "pas_interesse") return null;
  if (outcome === "sans_reponse") return nextFollowup(portfolio, followups, today).on;
  return toWeekday(addDays(today, 1));
}

/**
 * Prochaine action proposée quand le dossier change d'étape : l'envoi d'une maquette ou de pistes
 * se relance vite, un client actif ou installé se revoit au bout d'un mois. Null = inchangée.
 */
export function nextForStage(
  portfolio: PortfolioKey,
  stage: string,
  today: string,
): NextAction | null {
  const inDays = (label: string, days: number): NextAction => ({
    label,
    on: toWeekday(addDays(today, days)),
    at: null,
  });
  const inOneMonth = (label: string): NextAction => ({
    label,
    on: toWeekday(addMonths(today, 1)),
    at: null,
  });
  switch (`${portfolio}:${stage}`) {
    case "sites:maquette":
      return { label: "Appeler pour la maquette", on: toWeekday(today), at: null };
    case "ia:pistes":
      return inDays("Avis sur les pistes", 3);
    case "formation:proposition":
      return inDays("Avis sur la proposition", 3);
    case "formation:client":
      return inOneMonth("Bilan à 1 mois");
    case "ia:installee":
      return inOneMonth("Point de suivi du gain");
    case "caleido:actif":
      return inOneMonth("Point du mois");
    default:
      return null;
  }
}

/**
 * Après l'envoi d'une maquette de site, on rappelle deux heures plus tard ; en fin de journée ou
 * le week-end, le prochain jour ouvré à 9 h 30.
 */
export function mockupCall(now: Date, promised?: string): NextAction {
  const today = parisDay(now);
  const [hour, minute] = now
    .toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" })
    .split(":")
    .map(Number) as [number, number];
  const label = "Appeler pour la maquette";
  // L'heure annoncée au client passe avant tout ; déjà passée, c'est pour le jour ouvré suivant.
  if (promised) {
    const clock = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
    const on = promised > clock ? toWeekday(today) : toWeekday(addDays(today, 1));
    return { label, on, at: promised };
  }
  if (hour + 2 >= 18 || toWeekday(today) !== today) {
    return { label, on: toWeekday(addDays(today, 1)), at: "09:30" };
  }
  const time = `${String(hour + 2).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  return { label, on: today, at: time };
}

/** SMS ou email qui accompagne le lien de la maquette, à relire avant l'envoi. */
export function mockupMessage(input: { company: string; url: string; sender: string }): string {
  return [
    `Bonjour, c'est ${input.sender}. Comme promis, voici le site que j'ai préparé pour ${input.company} :`,
    input.url,
    "Regardez-le tranquillement, je vous rappelle comme convenu pour avoir votre avis.",
  ].join("\n");
}

/** Un devis accepté fait avancer le dossier ; null = l'étape ne change pas. */
export function stageAfterAcceptedQuote(portfolio: PortfolioKey, stage: string): string | null {
  const steps: Partial<Record<PortfolioKey, string[]>> = {
    formation: ["journee", "client"],
    ia: ["audit", "conception"],
    sites: ["vendu"],
  };
  const current = stageIndex(portfolio, stage);
  return steps[portfolio]?.find((s) => stageIndex(portfolio, s) > current) ?? null;
}

/** Relance automatique d'un devis sans réponse : 3 jours après l'envoi, puis 7. */
export function quoteFollowup(sentOn: string, today: string): NextAction {
  const age = daysBetween(sentOn, today);
  const days = QUOTE_FOLLOWUP_DAYS.find((d) => d > age) ?? age + 7;
  return { label: "Relancer le devis", on: toWeekday(addDays(sentOn, days)), at: null };
}

// ---------------------------------------------------------------------------
// Liste du jour
// ---------------------------------------------------------------------------

export type AgendaDeal = {
  id: string;
  portfolio: PortfolioKey;
  status: DealStatus;
  name: string;
  nextLabel: string | null;
  nextOn: string | null;
  nextAt: string | null;
};
export type AgendaTask = {
  id: string;
  dealId: string;
  portfolio: PortfolioKey;
  name: string;
  title: string;
  dueOn: string;
};
export type AgendaItem = {
  key: string;
  dealId: string;
  portfolio: PortfolioKey;
  name: string;
  detail: string;
  aside: string;
  late: boolean;
  kind: "contact" | "task";
};

/**
 * Tout ce qu'il y a à faire aujourd'hui : retards d'abord (le plus ancien en tête), puis les heures
 * convenues dans l'ordre, puis le reste.
 */
export function buildAgenda(
  deals: readonly AgendaDeal[],
  tasks: readonly AgendaTask[],
  today: string,
): AgendaItem[] {
  const rows = [
    ...deals
      .filter((d) => d.status !== "perdu" && d.nextOn !== null && d.nextOn <= today)
      .map((d) => ({
        on: d.nextOn!,
        at: d.nextAt,
        item: {
          key: `deal-${d.id}`,
          dealId: d.id,
          portfolio: d.portfolio,
          name: d.name,
          detail: d.nextLabel ?? "À contacter",
          aside:
            d.nextOn === today && !d.nextAt ? "À contacter" : dueLabel(d.nextOn!, d.nextAt, today),
          late: d.nextOn! < today,
          kind: "contact" as const,
        },
      })),
    ...tasks
      .filter((t) => t.dueOn <= today)
      .map((t) => ({
        on: t.dueOn,
        at: null,
        item: {
          key: `task-${t.id}`,
          dealId: t.dealId,
          portfolio: t.portfolio,
          name: t.name,
          detail: t.title,
          aside: t.dueOn === today ? "À faire" : dueLabel(t.dueOn, null, today),
          late: t.dueOn < today,
          kind: "task" as const,
        },
      })),
  ];
  const rank = (row: (typeof rows)[number]) =>
    row.on < today ? `0${row.on}` : row.at ? `1${row.at}` : "2";
  return rows
    .sort((a, b) => rank(a).localeCompare(rank(b)) || a.item.name.localeCompare(b.item.name, "fr"))
    .map((row) => row.item);
}

/**
 * Une valeur tapée à la main reprend l'écriture déjà utilisée si seuls les accents, les majuscules
 * ou les espaces changent : « royan » devient « Royan ».
 */
export function knownSpelling(value: string, known: readonly string[]): string {
  const plain = (v: string) =>
    v.normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+/g, " ").trim().toLowerCase();
  return known.find((k) => plain(k) === plain(value)) ?? value;
}

/** Valeurs différentes d'une liste, triées, sans les vides : choix d'un filtre. */
export function filterChoices(values: readonly (string | null)[]): string[] {
  return [...new Set(values.filter((v): v is string => Boolean(v)))].sort((a, b) =>
    a.localeCompare(b, "fr"),
  );
}

/**
 * Ordre d'une liste de prospects : ceux qui ont une date d'abord (la plus proche en tête), puis
 * par priorité, puis ceux qui ont le plus d'avis Google.
 */
export function compareDeals(
  a: { nextOn: string | null; priority: number | null; reviews: number | null },
  b: { nextOn: string | null; priority: number | null; reviews: number | null },
): number {
  if (a.nextOn !== b.nextOn) {
    if (!a.nextOn) return 1;
    if (!b.nextOn) return -1;
    return a.nextOn.localeCompare(b.nextOn);
  }
  return (a.priority ?? 9) - (b.priority ?? 9) || (b.reviews ?? 0) - (a.reviews ?? 0);
}

/** « Nadia · Cuisines du Port », ou le seul nom connu. */
export function dealName(company: string, contact: string | null): string {
  return contact ? `${contact.split(" ")[0]} · ${company}` : company;
}

// ---------------------------------------------------------------------------
// Devis
// ---------------------------------------------------------------------------

export function formatEuros(amount: number): string {
  return `${amount.toLocaleString("fr-FR", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  })} €`.replace(/\u202f/g, "\u00a0");
}

export type QuoteLine = { label: string; amount: number };

/** Lignes proposées pour un devis : pistes choisies (audit déduit), sinon l'offre du portefeuille. */
export function quoteLines(
  portfolio: PortfolioKey,
  options: readonly { title: string; price: number; chosen: boolean }[],
  auditPaid: boolean,
): QuoteLine[] {
  const chosen = options.filter((o) => o.chosen);
  if (portfolio === "ia" && chosen.length > 0) {
    const lines = chosen.map((o) => ({ label: o.title, amount: o.price }));
    const total = lines.reduce((sum, l) => sum + l.amount, 0);
    if (auditPaid) {
      lines.push({ label: "Journée d'audit déduite", amount: -Math.min(AUDIT_DEDUCTION, total) });
    }
    return lines;
  }
  const offer = PORTFOLIOS[portfolio].offer;
  return offer ? [{ label: offer.label, amount: offer.price }] : [];
}

export function quoteTotal(lines: readonly QuoteLine[]): number {
  return Math.round(lines.reduce((sum, l) => sum + l.amount, 0) * 100) / 100;
}

/** Texte à recopier dans Indy : coordonnées, lignes et total. */
export function quoteText(input: {
  company: string;
  contact: string | null;
  address: string | null;
  city: string | null;
  email: string | null;
  phone: string | null;
  lines: readonly QuoteLine[];
}): string {
  const who = [
    input.company,
    input.contact ? `À l'attention de ${input.contact}` : null,
    [input.address, input.city].filter(Boolean).join(", ") || null,
    input.email,
    input.phone,
  ].filter(Boolean);
  return [
    ...who,
    "",
    ...input.lines.map((l) => `${l.label} : ${formatEuros(l.amount)} HT`),
    `Total : ${formatEuros(quoteTotal(input.lines))} HT`,
  ].join("\n");
}

// ---------------------------------------------------------------------------
// Liste collée
// ---------------------------------------------------------------------------

export type PastedRow = {
  name: string;
  contact: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
};

export const PASTE_MAX_ROWS = 100;

/**
 * Lit une liste collée, une entreprise par ligne : « Entreprise ; contact ; téléphone ; ville ».
 * Séparateurs acceptés : point-virgule, tabulation ou barre. L'email et le téléphone sont reconnus
 * à leur forme, où qu'ils soient ; le reste suit l'ordre entreprise, contact, ville.
 */
export function parsePastedList(text: string): PastedRow[] {
  const seen = new Set<string>();
  const rows: PastedRow[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const cells = raw
      .split(/[;\t|]/)
      .map((c) => c.trim())
      .filter((c) => c && !/^-+$/.test(c));
    if (!cells.length) continue;
    const email = cells.find((c) => /^\S+@\S+\.\S+$/.test(c)) ?? null;
    const phone = cells.find((c) => /^\+?[\d\s().-]{8,30}$/.test(c)) ?? null;
    const [name, contact, city] = cells.filter((c) => c !== email && c !== phone);
    if (!name || /^(entreprise|nom|société)$/i.test(name)) continue;
    const id = name.toLocaleLowerCase("fr");
    if (seen.has(id)) continue;
    seen.add(id);
    rows.push({
      name: name.slice(0, 160),
      contact: contact?.slice(0, 120) ?? null,
      phone,
      email: email?.toLowerCase() ?? null,
      city: city?.slice(0, 120) ?? null,
    });
  }
  return rows.slice(0, PASTE_MAX_ROWS);
}

/** Lien sûr vers un site : seulement http(s), complété si besoin. */
export function safeUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  const candidate = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(candidate);
    return url.hostname.includes(".") && !/\s/.test(value) ? url.toString() : null;
  } catch {
    return null;
  }
}
