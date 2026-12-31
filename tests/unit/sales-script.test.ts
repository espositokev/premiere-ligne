import { describe, expect, it } from "vitest";

import { mockupCall } from "@/lib/domain/crm";
import {
  emptySlots,
  fillSlots,
  parseScript,
  scriptForDeal,
  scriptMessage,
  scriptParts,
  scriptValues,
  spokenTime,
} from "@/lib/domain/sales-script";

const SOURCE = `Une entrée.

### Premier appel

1. « Bonjour, [Prénom Nom] ? »
   - *Attends.*
2. « C'est moi. »
3. « Vous avez [nombre d’avis Google] avis. »
   - *S'il a un site, prends le tableau.*
4. « **C'est fait.** »
   - *Sinon : « autre phrase ».*
   - *Tais-toi.*

**Le ton :** posé.

### Réponses

| Il dit | Tu réponds |
| --- | --- |
| « Combien ? » | « Peu. » *Attends.* |

### Le SMS

> Bonjour [Prénom], voici [lien du site]. À [heure du rappel].

### Avec deux versions

1. « Celle-ci, [ce qu’elle a de plus, en une phrase]. »

### Avant

- [ ] Vérifier
- [ ] Appeler
`;
const VALUES = scriptValues({
  contact: "Paul Morel",
  company: "Garage X",
  reviews: "84",
  rating: "4.8",
  callback: "14:30",
  mockupUrl: "https://x.fr/",
});

describe("script de vente", () => {
  it("découpe chaque partie", () => {
    const { intro, sections } = parseScript(SOURCE);
    expect(intro).toEqual(["Une entrée."]);
    expect(sections.map((s) => s.blocks.map((b) => b.kind))).toEqual([
      ["steps", "text"],
      ["table"],
      ["message"],
      ["steps"],
      ["tasks"],
    ]);
    expect(sections[1]!.blocks[0]).toEqual({
      kind: "table",
      header: ["Il dit", "Tu réponds"],
      rows: [["« Combien ? »", "« Peu. » *Attends.*"]],
    });
  });
  it("remplit les crochets et laisse visibles ceux qui manquent", () => {
    expect(VALUES["note google"]).toBe("4,8");
    expect(fillSlots("[Prénom], [nombre d’avis Google] avis, [autre]", VALUES)).toBe(
      "Paul, 84 avis, [autre]",
    );
    expect(emptySlots("a [autre] b [autre]")).toEqual(["autre"]);
    expect(scriptMessage(parseScript(SOURCE).sections, VALUES)).toBe(
      "Bonjour Paul, voici https://x.fr/. À 14 h 30.",
    );
  });
  it("ne donne jamais un lien d'aperçu claude.ai", () => {
    const values = scriptValues({ contact: null, company: "X", mockupUrl: "https://claude.ai/a" });
    expect(values["lien du site"]).toBeNull();
    expect(values["prénom"]).toBeNull();
  });
  it("sépare ce qui se dit des consignes", () => {
    const parts = scriptParts("« Peu, **vraiment** [x]. » *Attends.*", {});
    expect(parts.find((p) => p.text === "vraiment")).toMatchObject({ bold: true, spoken: true });
    expect(parts.find((p) => p.missing)).toMatchObject({ text: "[x]" });
    expect(parts.at(-1)).toMatchObject({ text: "Attends.", aside: true, spoken: false });
  });
  it("prend les phrases de la fiche et cache la deuxième version", () => {
    const own = scriptForDeal(SOURCE, {
      phrase3: "Le mien.",
      phrase4: "Fait.",
      hasVersion2: false,
    });
    const steps = own.sections[0]!.blocks[0]!;
    if (steps.kind !== "steps") throw new Error("étapes attendues");
    expect(steps.items[2]).toEqual({ text: "« Le mien. »", notes: [] });
    expect(steps.items[3]).toEqual({ text: "« Fait. »", notes: ["*Tais-toi.*"] });
    expect(own.sections.some((s) => s.title === "Avec deux versions")).toBe(false);
    const two = scriptForDeal(SOURCE, { version2: "« Celle-ci bouge. »", hasVersion2: true });
    expect(JSON.stringify(two.sections[3])).toContain("« Celle-ci bouge. »");
  });
  it("dit l'heure et programme le rappel promis", () => {
    expect(spokenTime("12:00")).toBe("12 h");
    expect(spokenTime("")).toBeNull();
    // Lundi 4 janvier 2027, 10 h à Paris.
    const monday = new Date("2027-01-04T09:00:00Z");
    expect(mockupCall(monday, "12:15")).toMatchObject({ on: "2027-01-04", at: "12:15" });
    expect(mockupCall(monday, "09:30")).toMatchObject({ on: "2027-01-05", at: "09:30" });
  });
});
