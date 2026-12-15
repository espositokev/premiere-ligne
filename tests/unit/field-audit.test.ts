import { describe, expect, it } from "vitest";

import {
  buildAuditDossier,
  dossierFileName,
  painPointScore,
  rankPainPoints,
  scoreLevel,
  stepCompleteness,
  type AuditDossierInput,
} from "@/lib/domain/field-audit";

const emptyStep = {
  actor: null,
  gesture: null,
  tool: null,
  data_in_out: null,
  duration: null,
  frequency: null,
  pain_points: null,
  workarounds: null,
};

describe("priorité des irritants", () => {
  it("multiplie temps perdu, fréquence et facilité", () => {
    expect(painPointScore({ time_lost: 4, frequency: 5, ease: 3 })).toBe(60);
    expect(painPointScore({ time_lost: 1, frequency: 1, ease: 1 })).toBe(1);
    expect(painPointScore({ time_lost: 5, frequency: 5, ease: 5 })).toBe(125);
  });

  it("borne les notes entre 1 et 5", () => {
    expect(painPointScore({ time_lost: 9, frequency: 0, ease: 3 })).toBe(15);
  });

  it("classe du plus prioritaire au moins prioritaire, puis par temps perdu", () => {
    const ranked = rankPainPoints([
      { id: "a", description: "Relances oubliées", time_lost: 2, frequency: 5, ease: 4 },
      { id: "b", description: "Ressaisie des leads", time_lost: 4, frequency: 5, ease: 4 },
      { id: "c", description: "Devis manuels", time_lost: 5, frequency: 2, ease: 4 },
    ]);
    expect(ranked.map((p) => p.id)).toEqual(["b", "c", "a"]);
    expect(ranked[0]?.score).toBe(80);
  });

  it("donne un niveau lisible", () => {
    expect(scoreLevel(80)).toBe("haute");
    expect(scoreLevel(24)).toBe("moyenne");
    expect(scoreLevel(6)).toBe("basse");
  });
});

describe("complétude d'une étape", () => {
  it("compte les points de la trame remplis", () => {
    expect(stepCompleteness(emptyStep)).toBe(0);
    expect(
      stepCompleteness({ ...emptyStep, actor: "Vendeur", gesture: "Recopie", tool: "  " }),
    ).toBe(2);
  });
});

describe("dossier d'audit", () => {
  const input: AuditDossierInput = {
    client_name: "Concession Test",
    sector: "Automobile",
    headcount: "25 salariés",
    flow_studied: "Du lead à la vente",
    contacts: "Directeur commercial",
    context_notes: null,
    audit_date: "2026-12-17",
    steps: [
      {
        ...emptyStep,
        position: 2,
        actor: "Vendeur",
        gesture: "Envoie le devis\npar mail",
        tool: "Outlook",
      },
      {
        ...emptyStep,
        position: 1,
        actor: "Hôtesse",
        gesture: "Recopie le lead",
        duration: "5 min",
      },
    ],
    tools: [
      {
        name: "Logiciel DMS",
        used_by: "Vendeurs",
        data_held: "Fiches clients | véhicules",
        export_possible: "oui",
        connection_possible: "a_verifier",
        notes: null,
      },
    ],
    painPoints: [
      { id: "1", description: "Relances oubliées", time_lost: 2, frequency: 5, ease: 4 },
      { id: "2", description: "Ressaisie des leads", time_lost: 4, frequency: 5, ease: 4 },
    ],
    ideas: ["Relances préparées par l'IA", "  "],
    files: [{ file_name: "ecran-dms.jpg", caption: "Fiche client", step_position: 1 }],
  };
  const md = buildAuditDossier(input);

  it("commence par le titre et la consigne pour Claude", () => {
    expect(md.startsWith("# Dossier d'audit terrain — Concession Test")).toBe(true);
    expect(md).toContain("conception-solution-ia");
    expect(md).toContain("17/12/2026");
  });

  it("met les étapes dans l'ordre et signale ce qui n'a pas été noté", () => {
    expect(md.indexOf("Recopie le lead")).toBeLessThan(md.indexOf("Envoie le devis"));
    expect(md).toContain("### Étape 2 — Envoie le devis");
    expect(md).toContain("- **Le geste** : Envoie le devis ; par mail");
    expect(md).toMatch(/_Non noté : .*les irritants.*_/);
  });

  it("protège les cellules du tableau des outils", () => {
    expect(md).toContain(
      "| Logiciel DMS | Vendeurs | Fiches clients \\| véhicules | Oui | À vérifier | — |",
    );
  });

  it("classe les irritants par priorité", () => {
    expect(md.indexOf("Ressaisie des leads")).toBeLessThan(md.indexOf("Relances oubliées"));
    expect(md).toContain("| 1 | Ressaisie des leads | 4/5 | 5/5 | 4/5 | 80 |");
  });

  it("ignore les idées vides et liste les fichiers", () => {
    expect(md).toContain("- Relances préparées par l'IA");
    expect(md).not.toMatch(/^- \s*$/m);
    expect(md).toContain("- ecran-dms.jpg (étape 1) — Fiche client");
  });

  it("reste lisible sans aucune donnée", () => {
    const empty = buildAuditDossier({
      ...input,
      sector: null,
      steps: [],
      tools: [],
      painPoints: [],
      ideas: [],
      files: [],
    });
    expect(empty).toContain("_Aucune étape notée._");
    expect(empty).toContain("_Aucun irritant noté._");
    expect(empty).not.toContain("## 6.");
  });
});

describe("nom du fichier du dossier", () => {
  it("se forme à partir du client et de la date", () => {
    expect(dossierFileName("Garage Élan & Fils", "2026-12-17")).toBe(
      "dossier-audit-garage-elan-fils-2026-12-17.md",
    );
    expect(dossierFileName("!!!", null)).toBe("dossier-audit-client.md");
  });
});
