import { expect, test } from "@playwright/test";

import {
  admin,
  backendAvailable,
  createUser,
  loginWithCode,
  uniqueSuffix,
} from "./support/backend";

test.describe("Guide à télécharger", () => {
  test("la page présente le guide sans défilement horizontal", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Recevoir le guide" }).click();
    await expect(page).toHaveURL(/\/guide$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Vos managers forment-ils");
    await expect(page.getByRole("checkbox")).not.toBeChecked();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("un formulaire incomplet garde ce qui a été saisi", async ({ page }) => {
    await page.goto("/guide");
    await page.getByLabel("Prénom").fill("Paul");
    await page.getByLabel("Email professionnel").fill("paul");
    await page.getByRole("button", { name: "Recevoir le guide" }).click();
    await expect(page.getByText("Adresse email invalide")).toBeVisible();
    await expect(page.getByLabel("Prénom")).toHaveValue("Paul");
  });

  test("le visiteur télécharge, le super admin le rappelle puis le supprime", async ({
    page,
    browser,
  }) => {
    test.skip(!backendAvailable, "Nécessite Supabase local (CI)");
    const id = uniqueSuffix();
    const company = `Garage ${id}`;

    await page.goto("/guide");
    await page.getByLabel("Prénom").fill("Paul");
    await page.getByLabel("Entreprise").fill(company);
    await page.getByLabel("Email professionnel").fill(`paul.${id}@garage.test`);
    await page.getByLabel("Téléphone (facultatif)").fill("06 12 34 56 78");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Recevoir le guide" }).click();
    await expect(page.getByRole("heading", { name: "Votre guide est prêt" })).toBeVisible();

    const link = page.getByRole("link", { name: "Télécharger le guide (PDF)" });
    const response = await page.request.get((await link.getAttribute("href"))!);
    expect(response.headers()["content-type"]).toBe("application/pdf");
    expect((await response.body()).subarray(0, 4).toString()).toBe("%PDF");

    // Un lien inventé ramène au formulaire.
    await page.goto("/guide/telecharger/00000000-0000-4000-8000-000000000000");
    await expect(page).toHaveURL(/\/guide$/);

    // Sans accord : le guide est donné, mais personne n'est à rappeler.
    await page.getByLabel("Prénom").fill("Zoé");
    await page.getByLabel("Entreprise").fill(`Sans accord ${id}`);
    await page.getByLabel("Email professionnel").fill(`zoe.${id}@garage.test`);
    await page.getByRole("button", { name: "Recevoir le guide" }).click();
    await expect(page.getByRole("heading", { name: "Votre guide est prêt" })).toBeVisible();
    const { data } = await admin()
      .from("guide_contacts")
      .select("consent_at, downloaded_at")
      .eq("email", `zoe.${id}@garage.test`)
      .single();
    expect(data).toEqual({ consent_at: null, downloaded_at: null });

    const context = await browser.newContext();
    const adminPage = await context.newPage();
    const email = `super.guide.${id}@test.local`;
    await createUser({ email, firstName: "Kevin", lastName: "Fondateur", superAdmin: true });
    await loginWithCode(adminPage, email);
    await adminPage.goto("/admin/contacts");
    const row = adminPage.getByRole("listitem").filter({ hasText: company });
    await expect(row.getByRole("link", { name: "Appeler" })).toHaveAttribute(
      "href",
      "tel:0612345678",
    );
    const refused = adminPage.getByRole("listitem").filter({ hasText: `Sans accord ${id}` });
    await expect(refused.getByRole("link")).toHaveCount(0);

    // Qui accepte d'être rappelé arrive tout seul dans le portefeuille Formation, « À appeler ».
    await row.getByRole("link", { name: `Paul · ${company}` }).click();
    await expect(adminPage.getByRole("heading", { name: company, level: 1 })).toBeVisible();
    await expect(adminPage.getByText("A demandé le guide sur le site")).toBeVisible();
    await adminPage.goto("/admin/contacts");

    await row.getByRole("button", { name: "C'est fait" }).click();
    await expect(row.getByText(/^Rappelé le/)).toBeVisible();
    await row.getByRole("button", { name: "Supprimer" }).click();
    await row.getByRole("button", { name: "Confirmer" }).click();
    await expect(row).toHaveCount(0);
    await context.close();
  });
});
