import { expect, test } from "@playwright/test";

import { admin, backendAvailable, loginWithCode, uniqueSuffix } from "./support/backend";
import { seedTeam } from "./support/seed";

/** Un fichier WAV d'une seconde de silence : l'analyse est simulée en test (PL_AI_SIMULATION). */
function silentWav(): Buffer {
  const rate = 8000;
  const data = Buffer.alloc(rate);
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate, 28);
  header.writeUInt16LE(1, 32);
  header.writeUInt16LE(8, 34);
  header.write("data", 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

test.describe("Analyse d'appels", () => {
  test.skip(!backendAvailable, "Nécessite Supabase local (CI)");

  test("le manager envoie un appel, valide le bilan, et le commercial le voit", async ({
    browser,
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "ordinateur", "Parcours complet sur ordinateur uniquement");
    test.setTimeout(120_000);
    const seed = await seedTeam(uniqueSuffix());
    const client = admin();
    await client.from("organizations").update({ ai_plan: "pack_ia" }).eq("id", seed.orgId);

    await loginWithCode(page, seed.managerEmail);
    await page.goto(`/e/${seed.slug}/equipe/${seed.repId}?vue=appels`);
    await page.getByRole("link", { name: "Analyser un appel" }).click();
    await expect(page.getByRole("heading", { name: "Analyser un appel" })).toBeVisible();

    // Sans la case « client informé », rien ne part.
    await page.getByLabel("Fichier audio").setInputFiles({
      name: "appel.wav",
      mimeType: "audio/wav",
      buffer: silentWav(),
    });
    await page.getByLabel("Intitulé (facultatif)").fill("Rappel client VO");
    await page.getByRole("button", { name: "Analyser l'appel" }).click();
    await expect(page.getByText("Confirmez que le client a été informé").first()).toBeVisible();

    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Analyser l'appel" }).click();
    await page.waitForURL(/\/appels\/[0-9a-f-]{36}$/);
    await expect(page.getByRole("heading", { name: "Points forts" })).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.getByRole("heading", { name: "Axes de travail" })).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Créer un Dojo sur cet axe/ }).first(),
    ).toBeVisible();
    await expect(page.getByText("Texte de l'appel")).toBeVisible();

    await page.getByRole("button", { name: "Retenir" }).first().click();
    await expect(page.getByText(/1 note retenue/)).toBeVisible();
    await page.getByRole("button", { name: "Valider le bilan" }).click();
    await page.getByRole("button", { name: "Oui, valider" }).click();
    await expect(page.getByRole("heading", { name: "Notes validées" })).toBeVisible();
    await expect(
      page.getByText("Le fichier audio a été supprimé.", { exact: false }),
    ).toBeVisible();

    const repContext = await browser.newContext();
    const repPage = await repContext.newPage();
    await loginWithCode(repPage, seed.repEmail);
    await repPage.goto(`/e/${seed.slug}/moi?vue=appels`);
    await repPage.getByRole("link", { name: /Rappel client VO/ }).click();
    await expect(repPage.getByRole("heading", { name: "Points forts" })).toBeVisible();
    await expect(repPage.getByText("Texte de l'appel")).toHaveCount(0);
    await expect(repPage.getByRole("link", { name: /Créer un Dojo/ })).toHaveCount(0);
    await repContext.close();
  });

  test("sans Pack IA, l'onglet Appels propose l'option", async ({ page }) => {
    const seed = await seedTeam(uniqueSuffix());
    await loginWithCode(page, seed.managerEmail);
    await page.goto(`/e/${seed.slug}/equipe/${seed.repId}?vue=appels`);
    await expect(page.getByText("L'analyse d'appels fait partie du Pack IA")).toBeVisible();
  });
});
