import { expect, test } from "@playwright/test";

import { backendAvailable, createUser, loginWithCode, uniqueSuffix } from "./support/backend";
import { seedTeam } from "./support/seed";

test.describe("Options IA", () => {
  test.skip(!backendAvailable, "Nécessite Supabase local (CI)");

  test("le fondateur active le Pack IA et le responsable voit ses compteurs", async ({
    browser,
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "ordinateur", "Parcours sur ordinateur uniquement");
    const id = uniqueSuffix();
    const seed = await seedTeam(id);

    const email = `super.ia.${id}@test.local`;
    await createUser({ email, firstName: "Kevin", lastName: "Fondateur", superAdmin: true });
    await loginWithCode(page, email);
    await page.goto(`/admin/entreprises/${seed.orgId}`);
    await expect(page.getByLabel("Option active")).toHaveValue("aucune");
    await page.getByLabel("Option active").selectOption("pack_ia");
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByText("Option IA enregistrée").first()).toBeVisible();

    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    await loginWithCode(adminPage, seed.adminEmail);
    await adminPage.goto(`/e/${seed.slug}/parametres/entreprise`);
    await expect(adminPage.getByText("Pack IA", { exact: true })).toBeVisible();
    await expect(adminPage.getByText("Appels analysés ce mois-ci")).toBeVisible();
    await expect(adminPage.getByText("0 / 20")).toBeVisible();
    await adminContext.close();
  });

  test("sans option, la génération de Dojos par l'IA est proposée à l'activation", async ({
    page,
  }) => {
    const seed = await seedTeam(uniqueSuffix());
    await loginWithCode(page, seed.managerEmail);
    await page.goto(`/e/${seed.slug}/dojos/nouveau`);
    await expect(page.getByRole("button", { name: /Générer selon la méthode/ })).toBeDisabled();
  });

  test("un manager crée un Dojo sur un sujet d'actualité, sans sous-compétence", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "ordinateur", "Parcours sur ordinateur uniquement");
    const seed = await seedTeam(uniqueSuffix());
    await loginWithCode(page, seed.managerEmail);
    await page.goto(`/e/${seed.slug}/dojos/nouveau`);
    await page.getByRole("button", { name: /Un sujet d'actualité/ }).click();
    await page
      .getByLabel("Ce qu'il faut savoir")
      .fill(
        "Les frais de formalités ne sont plus obligatoires : on ne dit plus « c'est obligatoire ».",
      );
    await page.getByRole("button", { name: /Partir d.une page structurée/ }).click();
    await page.getByLabel("Titre du Dojo").fill("Frais de formalités : le bon discours");
    await page.getByRole("button", { name: "Créer le Dojo" }).click();
    await expect(page.getByRole("heading", { name: "Modifier le Dojo" })).toBeVisible();
    await expect(page.getByText("Sujet d'actualité", { exact: true })).toBeVisible();

    await page.goto(`/e/${seed.slug}/dojos`);
    await expect(page.getByRole("heading", { name: "Sujets d'actualité" })).toBeVisible();
    await expect(page.getByText("Frais de formalités : le bon discours")).toBeVisible();
  });

  test("le fondateur modifie les consignes IA et peut revenir en arrière", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "ordinateur", "Parcours sur ordinateur uniquement");
    const email = `super.consignes.${uniqueSuffix()}@test.local`;
    await createUser({ email, firstName: "Kevin", lastName: "Fondateur", superAdmin: true });
    await loginWithCode(page, email);
    await page.goto("/admin/consignes-ia");
    await expect(page.getByRole("heading", { name: "Consignes IA" })).toBeVisible();
    const method = page.getByLabel("Méthode de création d'un Dojo");
    await method.fill(`${await method.inputValue()}\n7. Toujours 4 scénarios offline.`);
    await page.getByLabel("Ce qui change (facultatif)").fill("Quatre scénarios");
    await page.getByRole("button", { name: "Enregistrer une nouvelle version" }).click();
    await expect(page.getByText(/Consignes enregistrées/).first()).toBeVisible();
    await expect(page.getByText("Quatre scénarios").first()).toBeVisible();
    await expect(page.getByText("En vigueur").first()).toBeVisible();
  });
});
