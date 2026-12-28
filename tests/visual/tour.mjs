#!/usr/bin/env node
/**
 * Visite guidée : photographie chaque écran avec les données de démonstration, sur téléphone et
 * sur ordinateur. Lancé en CI (workflow « Visite guidée ») après `scripts/seed-demo.mjs`.
 *
 * Sortie : captures/<numéro>-<nom>-<appareil>.jpg et captures/index.json (titres, descriptions).
 */
import { mkdirSync, writeFileSync } from "node:fs";

import { chromium, devices } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const BASE = process.env.APP_URL ?? "http://localhost:3100";
const MAILPIT = (process.env.MAILPIT_URL ?? "http://127.0.0.1:54324").replace(/\/$/, "");
const OUT = "captures";
mkdirSync(OUT, { recursive: true });

const db = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: { persistSession: false },
  },
);

async function one(query, label) {
  const { data, error } = await query;
  if (error || !data) throw new Error(`${label} : ${error?.message ?? "introuvable"}`);
  return data;
}

const org = await one(
  db.from("organizations").select("id").eq("slug", "concession-demo").single(),
  "entreprise",
);
const memberOf = async (email) => {
  const profile = await one(db.from("profiles").select("id").eq("email", email).single(), email);
  return (
    await one(
      db
        .from("memberships")
        .select("id")
        .eq("user_id", profile.id)
        .eq("organization_id", org.id)
        .single(),
      email,
    )
  ).id;
};
const leo = await memberOf("leo.bernard@demo.local");
const pendingCall = await one(
  db
    .from("call_analyses")
    .select("id")
    .eq("subject_membership_id", leo)
    .eq("status", "a_valider")
    .limit(1)
    .single(),
  "analyse d'appel à valider",
);
const ines = await memberOf("ines.robert@demo.local");
const tom = await memberOf("tom.martin@demo.local");
const toWrite = await one(
  db
    .from("coachings")
    .select("id")
    .eq("subject_membership_id", tom)
    .eq("status", "planifie")
    .limit(1)
    .single(),
  "coaching à rédiger",
);
const closed = await one(
  db
    .from("coachings")
    .select("id")
    .eq("subject_membership_id", leo)
    .eq("status", "cloture")
    .order("scheduled_at", { ascending: false })
    .limit(1)
    .single(),
  "coaching clôturé",
);
const draft = await one(
  db
    .from("evaluations")
    .select("id")
    .eq("subject_membership_id", ines)
    .eq("status", "brouillon")
    .limit(1)
    .single(),
  "brouillon",
);
const dojo = await one(
  db.from("dojo_sessions").select("dojo_id").eq("organization_id", org.id).limit(1).single(),
  "dojo",
);
const fieldAudit = await one(
  db.from("field_audits").select("id").like("client_name", "%(démo)%").limit(1).single(),
  "audit terrain",
);
const auditFlows = await one(
  db.from("field_audit_flows").select("id, kind").eq("audit_id", fieldAudit.id),
  "flux d'audit",
);
const crmDeal = await one(
  db
    .from("crm_deals")
    .select("id, crm_companies!inner(name)")
    .eq("portfolio", "sites")
    .eq("stage", "maquette")
    .like("crm_companies.sector", "%(démo)%")
    .limit(1)
    .single(),
  "fiche client",
);
const flowUrl = (kind, suffix = "") =>
  `/admin/audits/${fieldAudit.id}/flux/${auditFlows.find((f) => f.kind === kind).id}${suffix}`;
const e = "/e/concession-demo";

const personas = [
  {
    email: "admin@demo.local",
    who: "Toi (super admin)",
    pages: [
      [
        "admin",
        "/admin",
        "Aujourd'hui",
        "Tout ce qu'il y a à faire, tous portefeuilles confondus, le plus urgent en haut.",
      ],
      [
        "crm-portefeuilles",
        "/admin/portefeuilles",
        "Tes portefeuilles",
        "Un par activité, avec ses propres étapes et relances.",
      ],
      [
        "crm-formation",
        "/admin/portefeuilles/formation",
        "Un portefeuille par étapes",
        "Sur ordinateur, une carte se glisse d'une étape à l'autre.",
      ],
      [
        "crm-formation-liste",
        "/admin/portefeuilles/formation?vue=liste",
        "Un portefeuille en liste",
        "Toutes les personnes, rangées par étape, avec un menu déroulant.",
      ],
      [
        "crm-fiche",
        `/admin/fiches/${crmDeal.id}`,
        "Une fiche client",
        "L'étape, la prochaine action, les tâches, les notes, l'audit, les pistes et les devis.",
      ],
      [
        "crm-appel",
        `/admin/fiches/${crmDeal.id}/appel`,
        "Noter un appel",
        "Un résultat, une date déjà proposée, une note si besoin.",
      ],
      [
        "crm-ajout",
        "/admin/fiches/nouvelle?portefeuille=sites",
        "Ajouter un contact",
        "Le nom suffit.",
      ],
      [
        "crm-coller",
        "/admin/portefeuilles/sites/coller",
        "Coller une liste",
        "Une entreprise par ligne.",
      ],
      [
        "crm-clients",
        "/admin/clients",
        "Ton fichier clients",
        "Ce qui est vendu et livré, avec la date pour reprendre contact.",
      ],
      [
        "crm-plateforme",
        "/admin/plateforme",
        "La plateforme",
        "Les entreprises clientes et leur activité du mois.",
      ],
      [
        "admin-entreprise",
        `/admin/entreprises/${org.id}`,
        "Une entreprise cliente",
        "Sa matrice, ses utilisateurs, son statut, l'export et la suppression RGPD.",
      ],
      [
        "admin-modeles",
        "/admin/modeles",
        "Les modèles de matrice",
        "Tes deux modèles, copiés chez chaque nouveau client.",
      ],
      [
        "admin-audits",
        "/admin/audits",
        "Tes audits terrain",
        "La liste de tes journées d'audit chez les clients.",
      ],
      [
        "admin-audit-flux",
        `/admin/audits/${fieldAudit.id}`,
        "Un audit : ses flux",
        "Un audit = un client. Chaque flux a sa méthode : parcours, direct ou journée.",
      ],
      [
        "admin-audit-parcours",
        flowUrl("parcours"),
        "Un flux sur plusieurs jours",
        "Volumes, pertes et délais entre les grandes étapes, et l'étape qui bloque.",
      ],
      [
        "admin-audit-terrain",
        flowUrl("direct", "/terrain"),
        "Une observation en direct : le mode terrain",
        "La frise des étapes : trois mots, une étiquette, une photo ou une note vocale.",
      ],
      [
        "admin-audit-observations",
        flowUrl("direct"),
        "Une observation en direct : la mise au propre",
        "Le soir : pré-remplissage des 8 points, puis validation étape par étape.",
      ],
      [
        "admin-audit-releves",
        flowUrl("journee", "/releves"),
        "Une journée entière : les relevés",
        "Un toucher à intervalle régulier : la répartition de la journée.",
      ],
      [
        "admin-audit-synthese",
        `/admin/audits/${fieldAudit.id}?onglet=synthese`,
        "Un audit : la synthèse",
        "Ce que les flux font remonter, à trier, puis les irritants et les idées.",
      ],
      [
        "admin-audit-dossier",
        `/admin/audits/${fieldAudit.id}?onglet=dossier`,
        "Un audit : le dossier pour Claude",
        "À copier ou télécharger, puis à coller avec /conception-solution-ia.",
      ],
      [
        "admin-contacts",
        "/admin/contacts",
        "Tes contacts",
        "Qui a demandé le guide, qui rappeler, qui ne pas démarcher.",
      ],
      [
        "admin-journal",
        "/admin/journal",
        "Le journal d'activité",
        "Qui a fait quoi, dans toutes les entreprises.",
      ],
    ],
  },
  {
    email: "claire.martin@demo.local",
    who: "Claire, responsable de la concession",
    pages: [
      [
        "responsable-accueil",
        e,
        "Tableau de bord du responsable",
        "Indicateurs de toute la concession, par équipe, coachings par manager.",
      ],
      [
        "responsable-commerciaux",
        `${e}/equipe`,
        "Les commerciaux",
        "Tous les commerciaux, regroupés par équipe.",
      ],
      [
        "responsable-parametres",
        `${e}/parametres`,
        "Paramètres",
        "Utilisateurs, équipes, matrice, fonctionnement, journal.",
      ],
      [
        "responsable-fonctionnement",
        `${e}/parametres/entreprise`,
        "Fonctionnement de l'entreprise",
        "Auto-évaluation, demandes de coaching, alerte « sans coaching ».",
      ],
      [
        "responsable-matrice",
        `${e}/parametres/referentiel`,
        "La matrice de la concession",
        "Adaptable sur le terrain : ajouter, renommer, désactiver.",
      ],
      [
        "responsable-utilisateur",
        `${e}/parametres/utilisateurs/${leo}`,
        "Fiche utilisateur",
        "Rôle, équipe, « voir en tant que », export RGPD, désactivation.",
      ],
    ],
  },
  {
    email: "julien.petit@demo.local",
    who: "Julien, manager de l'équipe Nord",
    pages: [
      [
        "manager-accueil",
        e,
        "Tableau de bord du manager",
        "Comptes rendus à rédiger, commerciaux à suivre, radar et points faibles de l'équipe.",
      ],
      ["manager-coachings", `${e}/coachings`, "Les coachings", "À rédiger, demandes, à venir."],
      [
        "manager-semaine",
        `${e}/coachings?vue=semaine`,
        "La semaine",
        "Les coachings jour par jour.",
      ],
      [
        "manager-planifier",
        `${e}/coachings/nouveau?commercial=${leo}`,
        "Planifier un coaching",
        "Date, format, lieu, objectif, 1 à 3 compétences.",
      ],
      [
        "manager-compte-rendu",
        `${e}/coachings/${toWrite.id}`,
        "Rédiger un compte rendu",
        "Enregistré automatiquement, clôture en deux temps.",
      ],
      [
        "manager-cr-cloture",
        `${e}/coachings/${closed.id}`,
        "Un compte rendu clôturé",
        "Observations, points forts, axes de progrès, commentaire du commercial.",
      ],
      [
        "manager-fiche",
        `${e}/equipe/${leo}`,
        "Fiche d'un commercial",
        "Maîtrise, radar, matrice avec évolution.",
      ],
      [
        "manager-fiche-plan",
        `${e}/equipe/${leo}?vue=plan`,
        "Son plan de progrès",
        "Les actions, en retard en tête.",
      ],
      [
        "manager-appels",
        `${e}/equipe/${leo}?vue=appels`,
        "Ses appels analysés",
        "Pack IA : chaque appel envoyé, avec son statut.",
      ],
      [
        "manager-analyse-appel",
        `${e}/appels/${pendingCall.id}`,
        "Le débrief d'un appel",
        "L'IA, le regard de Léo et la décision du manager côte à côte, puis l'axe prioritaire.",
      ],
      [
        "manager-appel-envoi",
        `${e}/equipe/${leo}/appels/nouveau`,
        "Envoyer un appel",
        "Le fichier audio et la case « client informé », obligatoire.",
      ],
      [
        "manager-evaluation",
        `${e}/equipe/${ines}/evaluations/${draft.id}`,
        "Évaluer un commercial",
        "Notes de 0 à 4 en gros boutons, au pouce.",
      ],
      [
        "manager-actions",
        `${e}/equipe/actions`,
        "Actions de l'équipe",
        "Filtrables par commercial, compétence, retard.",
      ],
      ["manager-dojos", `${e}/dojos`, "Les Dojos", "Ta bibliothèque, rangée par compétence."],
      [
        "manager-dojo",
        `${e}/dojos/${dojo.dojo_id}`,
        "Un Dojo",
        "Théorie, pratique, mise en situation, et les séances notées.",
      ],
    ],
  },
  {
    email: "leo.bernard@demo.local",
    who: "Léo, commercial",
    pages: [
      [
        "commercial-progression",
        `${e}/moi`,
        "Ma progression",
        "« À faire pour toi », radar, matrice avec les niveaux.",
      ],
      ["commercial-plan", `${e}/moi/plan`, "Mon plan", "Ses actions, un tap pour avancer."],
      [
        "commercial-coachings",
        `${e}/coachings`,
        "Mes coachings",
        "À venir, demandes, comptes rendus, séances de Dojo.",
      ],
      [
        "commercial-cr",
        `${e}/coachings/${closed.id}`,
        "Un compte rendu reçu",
        "Il le lit et ajoute son commentaire.",
      ],
      [
        "commercial-demande",
        `${e}/coachings/demander`,
        "Demander un coaching",
        "Il choisit ce qu'il veut travailler.",
      ],
      [
        "commercial-appels",
        `${e}/moi?vue=appels`,
        "Mes appels",
        "Il envoie ses appels lui-même ; son manager est prévenu.",
      ],
      [
        "commercial-regard-appel",
        `${e}/appels/${pendingCall.id}`,
        "Son regard avant le débrief",
        "Tout le bilan tout de suite, et sa note face à chaque note de l'IA.",
      ],
      [
        "commercial-appel-envoi",
        `${e}/moi/appels/nouveau`,
        "Envoyer un de ses appels",
        "Même écran que le manager, en tutoiement.",
      ],
    ],
  },
];

async function loginCode(email) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const search = await fetch(
      `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
    );
    const body = await search.json();
    const first = body.messages?.[0];
    if (first) {
      const detail = await (await fetch(`${MAILPIT}/api/v1/message/${first.ID}`)).json();
      const match = `${detail.Text ?? ""} ${detail.HTML ?? ""}`.match(/\b(\d{6})\b/);
      if (match) {
        await fetch(`${MAILPIT}/api/v1/messages`, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ IDs: [first.ID] }),
        });
        return match[1];
      }
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Pas de code pour ${email}`);
}

const browser = await chromium.launch(
  process.env.PLAYWRIGHT_CHROME_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROME_PATH } : {},
);
const index = [];
let n = 0;
for (const persona of personas) {
  const contexts = {
    mobile: await browser.newContext({
      ...devices["iPhone 13"],
      locale: "fr-FR",
      timezoneId: "Europe/Paris",
    }),
    ordinateur: await browser.newContext({
      viewport: { width: 1440, height: 900 },
      locale: "fr-FR",
      timezoneId: "Europe/Paris",
    }),
  };
  for (const [device, context] of Object.entries(contexts)) {
    if (process.env.TOUR_THEME) {
      await context.addCookies([{ name: "pl-theme", value: process.env.TOUR_THEME, url: BASE }]);
    }
    const page = await context.newPage();
    await page.goto(`${BASE}/connexion`);
    await page.getByLabel("Adresse email professionnelle").fill(persona.email);
    await page.getByRole("button", { name: "Recevoir mon code" }).click();
    await page.getByLabel("Code reçu par email").waitFor();
    await page.getByLabel("Code reçu par email").fill(await loginCode(persona.email));
    await page.getByRole("button", { name: "Me connecter" }).click();
    await page.waitForURL((u) => !u.pathname.startsWith("/connexion"), { timeout: 20_000 });
    for (const [slug, path] of persona.pages) {
      await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(700);
      // Capture de la page entière : les éléments fixes (menus, barres d'action) reprennent leur place.
      await page.addStyleTag({
        content:
          ".fixed{position:static!important} aside.sticky{position:static!important;height:auto!important}",
      });
      const file = `${String(n + persona.pages.findIndex((p) => p[0] === slug)).padStart(2, "0")}-${slug}-${device}.jpg`;
      await page.screenshot({ path: `${OUT}/${file}`, fullPage: true, type: "jpeg", quality: 72 });
      console.log("📸", file);
    }
    await context.close();
  }
  for (const [i, [slug, path, title, text]] of persona.pages.entries()) {
    const num = String(n + i).padStart(2, "0");
    index.push({
      who: persona.who,
      title,
      text,
      path,
      mobile: `${num}-${slug}-mobile.jpg`,
      desktop: `${num}-${slug}-ordinateur.jpg`,
    });
  }
  n += persona.pages.length;
}
await browser.close();
writeFileSync(`${OUT}/index.json`, JSON.stringify(index, null, 2));
console.log(`✓ ${index.length} écrans photographiés`);
