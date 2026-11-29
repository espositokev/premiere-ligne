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

  test("le commercial envoie son appel et donne son regard, le manager débriefe et valide", async ({
    browser,
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== "ordinateur", "Parcours complet sur ordinateur uniquement");
    test.setTimeout(150_000);
    const seed = await seedTeam(uniqueSuffix());
    const client = admin();
    await client.from("organizations").update({ ai_plan: "pack_ia" }).eq("id", seed.orgId);

    // 1. Le commercial envoie son propre appel.
    await loginWithCode(page, seed.repEmail);
    await page.goto(`/e/${seed.slug}/moi?vue=appels`);
    await page.getByRole("link", { name: "Envoyer un appel" }).click();
    await expect(page.getByRole("heading", { name: "Envoyer un appel" })).toBeVisible();
    await page.getByLabel("Fichier audio").setInputFiles({
      name: "appel.wav",
      mimeType: "audio/wav",
      buffer: silentWav(),
    });
    await page.getByLabel("Intitulé (facultatif)").fill("Rappel client VO");
    // Sans la case « client informé », rien ne part.
    await page.getByRole("button", { name: "Analyser l'appel" }).click();
    await expect(page.getByText("Confirmez que le client a été informé").first()).toBeVisible();
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Analyser l'appel" }).click();
    await page.waitForURL(/\/appels\/[0-9a-f-]{36}$/);

    // 2. Il voit tout le bilan tout de suite, et donne son regard.
    await expect(page.getByRole("heading", { name: "Points forts" })).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.getByText("Texte de l'appel")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Ton regard avant le débrief" })).toBeVisible();
    await page.getByLabel("Ta note").first().selectOption("3");
    await page.getByLabel("Pourquoi").first().fill("J'ai posé plusieurs questions ouvertes");
    await page.getByLabel("Ce que tu retiens de cet appel").fill("Je bloque sur le financement");
    await page.getByRole("button", { name: "Enregistrer mon regard" }).click();
    await expect(page.getByText("Ton regard est enregistré")).toBeVisible();
    const analysisUrl = page.url();

    // 3. Le manager voit les deux regards, décide, choisit l'axe prioritaire et valide.
    const managerContext = await browser.newContext();
    const managerPage = await managerContext.newPage();
    await loginWithCode(managerPage, seed.managerEmail);
    await managerPage.goto(analysisUrl);
    await expect(managerPage.getByRole("heading", { name: "Débrief", exact: true })).toBeVisible();
    await expect(managerPage.getByText("J'ai posé plusieurs questions ouvertes")).toBeVisible();
    await expect(managerPage.getByText("Je bloque sur le financement")).toBeVisible();
    await expect(
      managerPage.getByRole("link", { name: /Créer un Dojo sur cet axe/ }).first(),
    ).toBeVisible();
    await managerPage.getByRole("button", { name: "Retenir" }).first().click();
    await expect(managerPage.getByText(/1 note retenue/)).toBeVisible();
    await managerPage.getByRole("button", { name: "Valider le débrief" }).click();
    await managerPage.getByRole("button", { name: "Oui, valider" }).click();
    await expect(managerPage.getByRole("heading", { name: "Décisions du débrief" })).toBeVisible();
    await expect(managerPage.getByText("Axe prioritaire ajouté au plan de progrès.")).toBeVisible();
    await expect(
      managerPage.getByText("Le fichier audio a été supprimé.", { exact: false }),
    ).toBeVisible();
    await managerContext.close();

    // 4. L'axe prioritaire est dans le plan de progrès du commercial.
    const { count } = await client
      .from("actions")
      .select("id", { count: "exact", head: true })
      .eq("subject_membership_id", seed.repId)
      .eq("source", "analyse_appel");
    expect(count).toBe(1);
  });

  test("sans Pack IA, l'onglet Appels propose l'option", async ({ page }) => {
    const seed = await seedTeam(uniqueSuffix());
    await loginWithCode(page, seed.managerEmail);
    await page.goto(`/e/${seed.slug}/equipe/${seed.repId}?vue=appels`);
    await expect(page.getByText("L'analyse d'appels fait partie du Pack IA")).toBeVisible();
  });
});
