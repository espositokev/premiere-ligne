import { expect, test, type Page } from "@playwright/test";

import {
  admin,
  backendAvailable,
  createUser,
  loginWithCode,
  uniqueSuffix,
} from "./support/backend";

async function founder(page: Page, id: string) {
  const email = `super.crm.${id}@test.local`;
  await createUser({ email, firstName: "Kevin", lastName: "Fondateur", superAdmin: true });
  await loginWithCode(page, email);
}

/** Champ à menu déroulant : prend « Autre » quand il y a déjà des valeurs (projets en parallèle). */
async function typeNew(page: Page, label: string, value: string) {
  const field = page.getByLabel(label, { exact: true });
  if ((await field.evaluate((el) => el.tagName)) === "SELECT") {
    await field.selectOption({ label: "+ Autre, à taper" });
  }
  await page.getByLabel(label, { exact: true }).fill(value);
}

async function noOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

test.describe("CRM du fondateur", () => {
  test.skip(!backendAvailable, "Nécessite Supabase local (CI)");

  test("un prospect va du premier appel au fichier clients", async ({ page }) => {
    test.slow();
    const id = uniqueSuffix();
    const name = `Pizzeria ${id}`;
    await founder(page, id);

    await page.goto("/admin/fiches/nouvelle?portefeuille=sites");
    await page.getByLabel("Entreprise ou nom").fill(name);
    await page.getByLabel("Téléphone").fill("06 12 34 56 78");
    // Une erreur dans les informations du site ne fait rien perdre ; elles suivent sur la fiche.
    await page.getByText("Le site (facultatif)").click();
    await page.getByLabel("Constat").fill("Aucun site sur sa fiche Google");
    await page.getByLabel("Priorité").fill("haute");
    await page.getByRole("button", { name: "Ajouter", exact: true }).click();
    await expect(page.getByText("Un nombre", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Entreprise ou nom")).toHaveValue(name);
    await page.getByLabel("Priorité").fill("1");
    await page.getByRole("button", { name: "Ajouter", exact: true }).click();
    await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
    await expect(page.getByText("étape 1 sur 4")).toBeVisible();
    await expect(page.getByRole("link", { name: "Appeler", exact: true })).toHaveAttribute(
      "href",
      "tel:0612345678",
    );
    await noOverflow(page);
    await expect(page.getByText("Aucun site sur sa fiche Google")).toBeVisible();
    const fiche = page.url();

    // Points du premier appel : une réponse coche la case, et tout reste après rechargement,
    // même quand on modifie ensuite les informations du site.
    const saved = () =>
      page.waitForResponse((r) => r.request().method() === "POST" && r.url() === fiche);
    let response = saved();
    await page.getByRole("checkbox", { name: "Je parle bien au gérant" }).check();
    await response;
    response = saved();
    await page.getByLabel(/^Réponse : Portable ou email/).fill("06 99 88 77 66");
    await page.getByLabel(/^Réponse : Portable ou email/).blur();
    await response;
    await expect(page.getByText("2 sur 6")).toBeVisible();
    await page.getByRole("button", { name: "Modifier : Le site" }).click();
    await typeNew(page, "Zone", "Royan");
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByText("Informations enregistrées")).toBeVisible();
    await page.reload();
    await expect(page.getByText("2 sur 6")).toBeVisible();
    await expect(page.getByLabel(/^Réponse : Portable ou email/)).toHaveValue("06 99 88 77 66");

    // Appel sans réponse : une date de relance est proposée, avec une note.
    await page.getByRole("link", { name: "Noter un appel" }).click();
    await expect(page.getByLabel("Prochaine relance")).not.toHaveValue("");
    await page.getByLabel("Une note (facultatif)").fill("Répondeur, fermé le lundi");
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await page.goto(fiche);
    await expect(page.getByText("1re relance")).toBeVisible();
    await expect(page.getByText("Répondeur, fermé le lundi")).toBeVisible();

    // Tâche du jour : elle apparaît dans « Aujourd'hui ».
    await page.getByRole("button", { name: "Ajouter une tâche" }).click();
    await page.getByLabel("Tâche", { exact: true }).fill("Faire la maquette");
    await page.getByRole("button", { name: "Ajouter la tâche" }).click();
    await expect(
      page.getByRole("button", { name: "Marquer comme faite : Faire la maquette" }),
    ).toBeVisible();
    await page.goto("/admin");
    await expect(page.getByRole("link", { name: new RegExp(name) })).toContainText(
      "Faire la maquette",
    );

    // Note, puis étape suivante et retour en arrière.
    await page.goto(fiche);
    await page.getByLabel("Nouvelle note").fill("Veut un menu en ligne");
    await page.getByRole("button", { name: "Ajouter la note" }).click();
    await expect(page.getByRole("listitem").filter({ hasText: "Veut un menu" })).toBeVisible();
    await expect(page.getByLabel("Nouvelle note")).toHaveValue("");
    await page.getByRole("button", { name: "Passer à : Maquette envoyée" }).click();
    await expect(page.getByText("étape 2 sur 4")).toBeVisible();
    await page.getByRole("button", { name: "Annuler le changement" }).click();
    await expect(page.getByText("étape 1 sur 4")).toBeVisible();

    // Devis fait dans Indy, suivi ici ; accepté, il fait avancer le dossier.
    await page.getByRole("button", { name: "Préparer un devis" }).click();
    await expect(page.getByText("Total HT")).toBeVisible();
    await page.getByRole("button", { name: "Le devis est envoyé" }).click();
    await expect(page.getByLabel("Montant HT")).toHaveValue("500");
    await page.getByRole("button", { name: "Suivre ce devis" }).click();
    await expect(page.getByText("En attente")).toBeVisible();
    await expect(page.getByText("Relancer le devis")).toBeVisible();
    await page.getByRole("button", { name: "Accepté", exact: true }).click();
    await expect(page.getByText("étape 3 sur 4")).toBeVisible();

    // Livré, puis rangé dans les clients avec une date.
    await page.getByRole("button", { name: "Passer à : En ligne" }).click();
    await page.getByRole("button", { name: "Ranger dans les clients" }).click();
    await page.getByRole("button", { name: "6 mois" }).click();
    await expect(page.getByText("Dans le fichier clients", { exact: true })).toBeVisible();
    await page.goto("/admin/clients");
    await expect(page.getByRole("link", { name: new RegExp(name) })).toContainText("500 €");
    await noOverflow(page);
  });

  test("une liste collée ne crée pas de doublon", async ({ page }) => {
    const id = uniqueSuffix();
    await founder(page, id);
    const list = `Grossiste ${id} ; Thomas Vidal ; Toulouse\nÉcole ${id}`;
    for (const expected of ["2 fiches ajoutées", "Aucune nouvelle fiche"]) {
      await page.goto("/admin/portefeuilles/caleido/coller");
      await typeNew(page, "Domaine d'activité (facultatif)", `Coiffure ${id}`);
      await page.getByLabel("Votre liste").fill(list);
      await page.getByRole("button", { name: "Ajouter la liste" }).click();
      await expect(page.getByText(expected)).toBeVisible();
    }
    await page.goto("/admin/portefeuilles/caleido?vue=liste");
    const row = page.getByRole("link", { name: new RegExp(`Grossiste ${id}`) });
    await expect(row).toHaveCount(1);
    await expect(row).toContainText(`Coiffure ${id}`);

    // À la création suivante, l'activité est dans le menu ; retapée autrement, elle ne se double pas.
    await page.goto("/admin/fiches/nouvelle?portefeuille=caleido");
    await page.getByLabel("Domaine d'activité").selectOption(`Coiffure ${id}`);
    await typeNew(page, "Domaine d'activité", `coiffure  ${id}`);
    await page.getByLabel("Entreprise ou nom").fill(`Partenaire ${id}`);
    await page.getByRole("button", { name: "Ajouter", exact: true }).click();
    await expect(page.getByText(`Coiffure ${id}`, { exact: true })).toBeVisible();
    await noOverflow(page);
  });

  test("retrouver qui rappelle, envoyer la maquette, télécharger les fiches", async ({ page }) => {
    const id = uniqueSuffix();
    const name = `Mecano ${id}`;
    const mobile = `07${String(Date.now()).slice(-8)}`;
    await founder(page, id);
    await page.goto("/admin/fiches/nouvelle?portefeuille=sites");
    await page.getByLabel("Entreprise ou nom").fill(name);
    await page.getByLabel("Téléphone").fill("05 46 00 00 00");
    await page.getByText("Le site (facultatif)").click();
    await page.getByLabel("Maquette").fill("maquette-exemple.fr");
    await page.getByRole("button", { name: "Ajouter", exact: true }).click();
    await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
    const fiche = page.url();

    // Le portable donné pendant l'appel sert au SMS et à la recherche ; le fixe, non.
    const saved = page.waitForResponse((r) => r.request().method() === "POST" && r.url() === fiche);
    await page.getByLabel(/^Réponse : Portable ou email/).fill(mobile);
    await page.getByLabel(/^Réponse : Portable ou email/).blur();
    await saved;
    await page.reload();
    await page.getByRole("button", { name: "Envoyer la maquette" }).click();
    await expect(page.getByRole("link", { name: "Ouvrir le SMS" })).toHaveAttribute(
      "href",
      new RegExp(`^sms:${mobile}\\?&body=.*maquette-exemple\\.fr`),
    );
    await noOverflow(page);
    await page.getByRole("button", { name: "C'est envoyé" }).click();
    await expect(page.getByText("étape 2 sur 4")).toBeVisible();
    await expect(page.getByText("Appeler pour la maquette")).toBeVisible();

    await page.goto("/admin");
    await page.getByRole("button", { name: /Rechercher/ }).click();
    await page
      .getByRole("combobox", { name: "Un nom ou un numéro de téléphone" })
      .fill(`+33 ${mobile.slice(1)}`);
    await page.getByRole("option", { name: new RegExp(name) }).click();
    await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();

    await page.goto("/admin/portefeuilles");
    await expect(page.getByRole("link", { name: "Télécharger mes fiches" })).toBeVisible();
    const csv = await (await page.request.get("/admin/export/fiches")).text();
    const line = csv.slice(csv.indexOf(name));
    expect(line).toContain(mobile);
  });

  test("un audit ouvert depuis la fiche IA y reste rattaché", async ({ page }) => {
    const id = uniqueSuffix();
    const name = `Plomberie ${id}`;
    await founder(page, id);
    await page.goto("/admin/fiches/nouvelle?portefeuille=ia");
    await page.getByLabel("Entreprise ou nom").fill(name);
    await page.getByRole("button", { name: "Ajouter", exact: true }).click();
    await page.getByRole("link", { name: "Nouvel audit" }).click();
    await expect(page.getByLabel("Client", { exact: true })).toHaveValue(name);
    await page.getByRole("button", { name: "Créer l'audit" }).click();
    await page.getByRole("link", { name: "← Fiche client" }).click();
    await expect(page.getByRole("link", { name: /Audit terrain/ })).toBeVisible();

    // La piste choisie alimente le devis.
    await page.getByRole("button", { name: "Ajouter une piste" }).click();
    await page.getByLabel("Piste", { exact: true }).fill("Devis automatiques");
    await page.getByLabel("Prix HT").fill("3500");
    await page.getByRole("button", { name: "Ajouter la piste" }).click();
    await page.getByRole("button", { name: "Choisie par le client" }).click();
    await expect(page.getByRole("button", { name: "Retirer du choix" })).toBeVisible();
    await page.getByRole("button", { name: "Préparer un devis" }).click();
    await expect(page.getByText("Copiez ces informations")).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: "Total HT" })).toContainText("500");
  });

  test("un commercial n'a pas accès au CRM", async ({ page }) => {
    const id = uniqueSuffix();
    const { data: org } = await admin()
      .from("organizations")
      .insert({ name: `Fermé ${id}`, slug: `ferme-${id}` })
      .select("id")
      .single();
    const email = `rep.crm.${id}@test.local`;
    const user = await createUser({ email, firstName: "Léo", lastName: "Vendeur" });
    const userId = typeof user === "string" ? user : (user as { id: string }).id;
    await admin()
      .from("memberships")
      .insert({ organization_id: org!.id, user_id: userId, role: "sales_rep" });
    await loginWithCode(page, email);
    await page.goto("/admin/portefeuilles");
    await expect(page).not.toHaveURL(/\/admin\/portefeuilles/);
  });
});
