import { expect, test } from "@playwright/test";

import { type Page } from "@playwright/test";

import { backendAvailable, createUser, loginWithCode, uniqueSuffix } from "./support/backend";

/** Crée un flux depuis la page de l'audit : méthode, nom, puis le bon écran s'ouvre. */
async function newFlow(page: Page, method: string, name: string) {
  await page.getByRole("button", { name: "+ Nouveau flux" }).click();
  await page.getByRole("dialog").getByText(method, { exact: true }).click();
  await page.getByLabel("Nom du flux").fill(name);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /^Créer/ })
    .click();
}

test.describe("Audits terrain (super admin)", () => {
  test.skip(!backendAvailable, "Nécessite Supabase local (CI)");

  test("le super admin mène un audit et obtient le dossier pour Claude", async ({ page }) => {
    const id = uniqueSuffix();
    const email = `super.audit.${id}@test.local`;
    await createUser({ email, firstName: "Kevin", lastName: "Fondateur", superAdmin: true });
    await loginWithCode(page, email);

    await page.goto("/admin/audits");
    await expect(page.getByRole("heading", { name: "Audits terrain" })).toBeVisible();
    await page.getByRole("link", { name: "Nouvel audit" }).first().click();
    await page.getByLabel("Client").fill(`Concession ${id}`);
    await page.getByLabel("Sujet de l'audit").fill("Du lead à la vente");
    await page.getByRole("button", { name: "Créer l'audit" }).click();
    await expect(page.getByRole("heading", { name: `Concession ${id}` })).toBeVisible();

    // Un flux observé en direct, puis une étape remplie champ par champ (enregistrement automatique).
    await newFlow(page, "Une observation en direct", "Accueil des leads");
    await page.getByRole("link", { name: "Quitter le mode terrain" }).click();
    await expect(page.getByRole("heading", { name: "Accueil des leads" })).toBeVisible();
    await page.getByRole("button", { name: "+ Ajouter une étape à la main" }).click();
    await expect(page.getByText(/^Étape 1 ·/)).toBeVisible();
    await page.getByLabel("Qui").fill("Hôtesse");
    await page.getByLabel("Le geste").fill("Recopie le lead du site dans le logiciel");
    await page.getByLabel("L'outil").click();
    await expect(page.getByText("Enregistré").first()).toBeVisible();

    // Synthèse : un irritant vu hors flux, ajouté à la main avec ses notes.
    await page.getByRole("link", { name: `← Concession ${id}` }).click();
    await expect(page.getByText("Accueil des leads")).toBeVisible();
    await page.getByRole("link", { name: /^Synthèse/ }).click();
    await page.getByLabel("Irritant", { exact: true }).fill("Ressaisie des leads");
    await page
      .getByRole("radiogroup", { name: "Temps perdu" })
      .getByRole("radio", { name: "5" })
      .click();
    await page.getByRole("button", { name: "Ajouter l'irritant" }).click();
    await expect(page.getByText(/Priorité .* · 45/)).toBeVisible();

    // Dossier : tout est repris, prêt à copier.
    await page.getByRole("link", { name: "Dossier" }).click();
    const dossier = page.locator("pre");
    await expect(dossier).toContainText(`# Dossier d'audit terrain — Concession ${id}`);
    await expect(dossier).toContainText("### Flux 1 — Accueil des leads (observation en direct)");
    await expect(dossier).toContainText("Recopie le lead du site dans le logiciel");
    await expect(dossier).toContainText("| 1 | Ressaisie des leads | 5/5 | 3/5 | 3/5 | 45 |");
    await expect(page.getByRole("link", { name: "Télécharger (.md)" })).toBeVisible();

    // Suppression : il faut retaper le nom du client, puis l'audit disparaît de la liste.
    await page.getByRole("link", { name: "Contexte et outils" }).click();
    await page.getByRole("button", { name: "Supprimer l'audit" }).click();
    await page.getByLabel(/Tapez « Concession/).fill("autre chose");
    await page.getByRole("button", { name: "Supprimer définitivement" }).click();
    await expect(page.getByText("Tapez exactement le nom du client pour confirmer.")).toBeVisible();
    await page.getByLabel(/Tapez « Concession/).fill(`Concession ${id}`);
    await page.getByRole("button", { name: "Supprimer définitivement" }).click();
    await expect(page).toHaveURL(/\/admin\/audits$/);
    await expect(page.getByText(`Concession ${id}`)).toHaveCount(0);
  });

  test("mode terrain : notes en flux, pré-remplissage puis validation", async ({ page }) => {
    const id = uniqueSuffix();
    const email = `super.terrain.${id}@test.local`;
    await createUser({ email, firstName: "Kevin", lastName: "Fondateur", superAdmin: true });
    await loginWithCode(page, email);

    await page.goto("/admin/audits/nouveau");
    await page.getByLabel("Client").fill(`Garage ${id}`);
    await page.getByRole("button", { name: "Créer l'audit" }).click();
    await expect(page.getByRole("heading", { name: `Garage ${id}` })).toBeVisible();

    // Sur le terrain : deux étapes notées en trois mots, avec une étiquette.
    await newFlow(page, "Une observation en direct", "Prise en charge atelier");
    await page.getByRole("button", { name: "Première étape" }).click();
    const note = page.getByLabel("Note de l'étape en cours");
    await expect(note).toBeEnabled();
    await note.fill("Recopie la fiche");
    await page.getByRole("button", { name: "Ressaisie" }).click();
    await expect(page.getByRole("button", { name: "Ressaisie" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.getByRole("button", { name: "+ Étape suivante" }).click();
    await expect(note).toBeEnabled();
    await expect(note).toHaveValue("");
    await note.fill("Appelle le magasin");
    await note.blur();
    await expect(page.getByText("Recopie la fiche")).toBeVisible();
    await page.waitForTimeout(500);
    await page.getByRole("link", { name: "Quitter le mode terrain" }).click();

    // Le soir : pré-remplissage, vérification, validation.
    await expect(page.getByText("0 / 2 validées")).toBeVisible();
    await page.getByRole("button", { name: "Pré-remplir les étapes avec l'IA" }).click();
    await expect(page.getByText("2 étapes pré-remplies, à vérifier").first()).toBeVisible();
    await expect(page.getByText(/Pré-rempli d'après vos notes/).first()).toBeVisible();
    await expect(page.getByLabel("Qui").first()).toHaveValue("Réceptionnaire");
    await page.getByRole("button", { name: "Valider l'étape" }).first().click();
    await expect(page.getByText("1 / 2 validées")).toBeVisible();

    // Synthèse : l'étape étiquetée « Ressaisie » remonte, on l'ajoute aux irritants.
    await page.getByRole("link", { name: `← Garage ${id}` }).click();
    await page.getByRole("link", { name: /^Synthèse/ }).click();
    await expect(page.getByText("À trier (1)")).toBeVisible();
    await page.getByRole("button", { name: "Ajouter aux irritants" }).click();
    await expect(page.getByText("À trier")).toHaveCount(0);
    await expect(page.getByText(/Recopie la fiche \(ressaisie\)/).first()).toBeVisible();

    await page.getByRole("link", { name: "Dossier" }).click();
    await expect(page.locator("pre")).toContainText("**Étiquettes** : Ressaisie");
    await expect(page.locator("pre")).toContainText("Recopie la fiche (ressaisie)");
  });

  test("parcours sur la durée et relevés de journée", async ({ page }) => {
    const id = uniqueSuffix();
    const email = `super.parcours.${id}@test.local`;
    await createUser({ email, firstName: "Kevin", lastName: "Fondateur", superAdmin: true });
    await loginWithCode(page, email);

    await page.goto("/admin/audits/nouveau");
    await page.getByLabel("Client").fill(`Menuiserie ${id}`);
    await page.getByRole("button", { name: "Créer l'audit" }).click();
    await expect(page.getByRole("heading", { name: `Menuiserie ${id}` })).toBeVisible();

    // Parcours : trois étapes, deux volumes, la transformation se calcule.
    await newFlow(page, "Un parcours sur plusieurs jours", "De la demande à la commande");
    await expect(page.getByRole("heading", { name: "De la demande à la commande" })).toBeVisible();
    for (const name of ["Demande de devis", "Devis envoyé", "Commande signée"]) {
      await page.getByLabel("Nouvelle étape du parcours").fill(name);
      await page.getByRole("button", { name: "+ Ajouter l'étape" }).click();
      await expect(page.getByText(new RegExp(`· ${name}$`))).toBeVisible();
    }
    await page.getByText("1 · Demande de devis").click();
    await page.getByLabel("Volume", { exact: true }).first().fill("120");
    await page.getByLabel("Délai jusqu'à la suivante").first().fill("2,5");
    await page.getByLabel("Volume", { exact: true }).first().blur();
    await expect(page.getByText("Enregistré").first()).toBeVisible();
    await page.getByText("3 · Commande signée").click();
    await page.getByLabel("Volume", { exact: true }).last().fill("60");
    await page.getByLabel("Volume", { exact: true }).last().blur();
    await expect(page.getByText("50 %").first()).toBeVisible();

    // Journée entière : deux touchers, la répartition apparaît.
    await page.getByRole("link", { name: `← Menuiserie ${id}` }).click();
    await newFlow(page, "Une journée entière", "Prospection de Julie");
    await page.getByRole("button", { name: "Ressaisie" }).click();
    await expect(page.getByText("Sa journée, après 1 relevé")).toBeVisible();
    await page.getByRole("button", { name: "Appel utile" }).click();
    await expect(page.getByText("Sa journée, après 2 relevés")).toBeVisible();
    await expect(page.getByText("Prochain relevé dans")).toBeVisible();
    await page.getByRole("link", { name: "Quitter les relevés" }).click();
    await expect(page.getByText("Sa journée, après 2 relevés")).toBeVisible();

    // L'audit liste les deux flux ; le dossier les reprend chacun dans sa partie.
    await page.getByRole("link", { name: `← Menuiserie ${id}` }).click();
    await expect(page.getByText("2 relevés · 50 % de ressaisie")).toBeVisible();
    await page.getByRole("link", { name: "Dossier" }).click();
    await expect(page.locator("pre")).toContainText(
      "### Flux 1 — De la demande à la commande (sur plusieurs jours)",
    );
    await expect(page.locator("pre")).toContainText(
      "### Flux 2 — Prospection de Julie (journée entière)",
    );
  });

  test("un utilisateur qui n'est pas super admin n'accède pas aux audits", async ({ page }) => {
    const id = uniqueSuffix();
    const email = `simple.${id}@test.local`;
    await createUser({ email, firstName: "Paul", lastName: "Durand" });
    await loginWithCode(page, email);
    await page.goto("/admin/audits");
    await expect(page).not.toHaveURL(/\/admin\/audits/);
  });
});
