import { expect, test } from "@playwright/test";

import { backendAvailable, createUser, loginWithCode, uniqueSuffix } from "./support/backend";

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
    await page.getByLabel("Flux étudié").fill("Du lead à la vente");
    await page.getByRole("button", { name: "Créer l'audit" }).click();

    // Observations : une étape, remplie champ par champ (enregistrement automatique).
    await expect(page.getByRole("heading", { name: `Concession ${id}` })).toBeVisible();
    await page.getByRole("button", { name: "+ Ajouter une étape" }).click();
    await expect(page.getByText("Étape 1", { exact: true })).toBeVisible();
    await page.getByLabel("Qui").fill("Hôtesse");
    await page.getByLabel("Le geste").fill("Recopie le lead du site dans le logiciel");
    await page.getByLabel("L'outil").click();
    await expect(page.getByText("Enregistré").first()).toBeVisible();

    // Irritants : ajout avec ses notes.
    await page.getByRole("link", { name: "Irritants" }).click();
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
    await expect(dossier).toContainText("Recopie le lead du site dans le logiciel");
    await expect(dossier).toContainText("| 1 | Ressaisie des leads | 5/5 | 3/5 | 3/5 | 45 |");
    await expect(page.getByRole("link", { name: "Télécharger (.md)" })).toBeVisible();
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
