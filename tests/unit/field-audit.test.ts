import { describe, expect, it } from "vitest";

import {
  buildAuditDossier,
  buildPrefillPrompt,
  buildSuggestions,
  flowHighlights,
  dossierFileName,
  formatMinutes,
  formatNumber,
  formatPercent,
  funnelSummary,
  mergeProposal,
  sampleBreakdown,
  secondsUntilNextSample,
  painPointScore,
  parsePrefillResponse,
  rankPainPoints,
  scoreLevel,
  stepCompleteness,
  stepDurations,
  toggleTag,
  validationProgress,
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

describe("prise de notes en flux", () => {
  it("pose et retire une étiquette, dans l'ordre de la liste", () => {
    expect(toggleTag([], "irritant")).toEqual(["irritant"]);
    expect(toggleTag(["irritant"], "attente")).toEqual(["attente", "irritant"]);
    expect(toggleTag(["attente", "irritant"], "attente")).toEqual(["irritant"]);
    expect(toggleTag(["inconnue"], "idee")).toEqual(["idee"]);
  });

  it("mesure la durée de chaque étape jusqu'à la suivante", () => {
    const at = (m: number) => new Date(Date.UTC(2026, 11, 16, 8, m)).toISOString();
    expect(stepDurations([at(0), at(9), at(17)])).toEqual([9, 8, null]);
    expect(stepDurations([at(0), at(9)], new Date(Date.UTC(2026, 11, 16, 8, 30)))).toEqual([9, 21]);
    expect(stepDurations([at(0), null, at(5)])).toEqual([null, null, null]);
  });

  it("écrit les durées simplement", () => {
    expect(formatMinutes(0)).toBe("moins d'1 min");
    expect(formatMinutes(9)).toBe("9 min");
    expect(formatMinutes(60)).toBe("1 h");
    expect(formatMinutes(65)).toBe("1 h 05");
  });

  it("compte les étapes validées", () => {
    expect(validationProgress([{ validated_at: "x" }, { validated_at: null }])).toEqual({
      validated: 1,
      total: 2,
    });
  });

  it("ne remplace jamais ce que l'auditeur a écrit, et préfère la durée mesurée", () => {
    const step = {
      actor: "Vendeur",
      gesture: null,
      tool: "",
      data_in_out: null,
      duration: null,
      frequency: null,
      pain_points: null,
      workarounds: null,
    };
    const patch = mergeProposal(
      step,
      { actor: "Hôtesse", gesture: "Recopie la fiche", tool: "  ", duration: "5 min" },
      9,
    );
    expect(patch).toEqual({
      gesture: "Recopie la fiche",
      duration: "9 min (mesuré sur le terrain)",
    });
    expect(mergeProposal(step, { duration: "5 min" }, null)).toEqual({ duration: "5 min" });
  });

  it("lit la réponse de l'IA et ignore les étapes inconnues", () => {
    const text =
      'Voici :\n```json\n{"steps":[{"id":"a","actor":"Vendeur","tool":null},{"id":"zz","actor":"x"}]}\n```';
    const map = parsePrefillResponse(text, ["a", "b"]);
    expect(map?.get("a")).toMatchObject({ actor: "Vendeur", tool: null });
    expect(map?.has("zz")).toBe(false);
    expect(parsePrefillResponse("pas de JSON", ["a"])).toBeNull();
    expect(parsePrefillResponse('{"steps":"non"}', ["a"])).toBeNull();
  });

  it("donne à l'IA les notes de terrain comme des données", () => {
    const prompt = buildPrefillPrompt({
      clientName: "Garage du Port",
      sector: null,
      flowStudied: "Prise en charge",
      contextNotes: null,
      steps: [
        {
          id: "a",
          time: "08:49",
          measuredMinutes: 9,
          quickNote: "Recopie la fiche",
          tags: ["ressaisie"],
          voiceTranscript: "Il râle",
          photoCaptions: ["Fiche papier"],
          filled: { actor: "Réceptionnaire" },
        },
      ],
    });
    expect(prompt).toContain('<etape id="a">');
    expect(prompt).toContain("Durée mesurée : 9 min");
    expect(prompt).toContain("Étiquettes : Ressaisie");
    expect(prompt).toContain("Note vocale transcrite : Il râle");
    expect(prompt).toContain("Déjà écrit — Qui : Réceptionnaire");
  });

  it("reprend les notes de terrain dans le dossier", () => {
    const dossier = buildAuditDossier({
      client_name: "Garage",
      sector: null,
      headcount: null,
      flow_studied: null,
      contacts: null,
      context_notes: null,
      audit_date: null,
      steps: [
        {
          position: 1,
          actor: null,
          gesture: null,
          tool: null,
          data_in_out: null,
          duration: null,
          frequency: null,
          pain_points: null,
          workarounds: null,
          quick_note: "Recopie la fiche",
          tags: ["irritant"],
          voice_transcript: "Il râle",
        },
      ],
      tools: [],
      painPoints: [],
      ideas: [],
      files: [],
    });
    expect(dossier).toContain("### Étape 1 — Recopie la fiche");
    expect(dossier).toContain("- **Étiquettes** : Irritant");
    expect(dossier).toContain("- **Note vocale (transcription)** : Il râle");
  });
});

describe("parcours sur la durée", () => {
  const stage = (
    id: string,
    volume: number | null,
    extra: Partial<Parameters<typeof funnelSummary>[0][number]> = {},
  ) => ({
    id,
    name: id,
    volume,
    lost: null,
    delay_days: null,
    is_bottleneck: false,
    ...extra,
  });

  it("déduit les pertes des volumes, calcule la transformation et le délai total", () => {
    const f = funnelSummary([
      stage("a", 120, { delay_days: 1 }),
      stage("b", 102, { delay_days: 3 }),
      stage("c", 68, { delay_days: 9 }),
    ]);
    expect(f.stages.map((st) => st.lostToNext)).toEqual([18, 34, null]);
    expect(f.stages[0]?.lossRate).toBeCloseTo(0.15);
    expect(f.stages[2]?.widthPct).toBeCloseTo(56.67, 1);
    expect(f.conversion).toBeCloseTo(68 / 120);
    expect(f.totalDelay).toBe(4);
    expect(f.bottleneckId).toBe("b");
  });

  it("préfère les pertes saisies et le blocage désigné à la main", () => {
    const f = funnelSummary([
      stage("a", 100, { lost: 5 }),
      stage("b", 50, { is_bottleneck: true }),
      stage("c", 40),
    ]);
    expect(f.stages[0]?.lostToNext).toBe(5);
    expect(f.bottleneckId).toBe("b");
  });

  it("reste prudent quand les chiffres manquent", () => {
    const f = funnelSummary([stage("a", null), stage("b", null)]);
    expect(f.entry).toBeNull();
    expect(f.conversion).toBeNull();
    expect(f.totalDelay).toBeNull();
    expect(f.bottleneckId).toBeNull();
    expect(funnelSummary([]).stages).toEqual([]);
  });
});

describe("relevés de journée", () => {
  it("donne la répartition, de la plus fréquente à la moins fréquente", () => {
    const b = sampleBreakdown([
      { activity: "ressaisie" },
      { activity: "appel_utile" },
      { activity: "ressaisie" },
      { activity: "inconnue" },
    ]);
    expect(b.total).toBe(3);
    expect(b.items.map((i) => [i.key, i.count])).toEqual([
      ["ressaisie", 2],
      ["appel_utile", 1],
    ]);
    expect(formatPercent(b.items[0]?.share ?? 0)).toBe("67 %");
  });

  it("compte le temps avant le prochain relevé", () => {
    const last = "2026-12-16T09:00:00.000Z";
    const t = Date.parse(last);
    expect(secondsUntilNextSample(null, 15, t)).toBe(0);
    expect(secondsUntilNextSample(last, 15, t + 60_000)).toBe(14 * 60);
    expect(secondsUntilNextSample(last, 15, t + 20 * 60_000)).toBe(0);
  });

  it("écrit les nombres à la française", () => {
    expect(formatNumber(2.5)).toBe("2,5");
    expect(formatNumber(1250).replace(/\s/g, " ")).toBe("1 250");
  });

  it("met le parcours, les relevés et les leviers dans le dossier", () => {
    const md = buildAuditDossier({
      client_name: "Menuiserie",
      sector: null,
      headcount: null,
      flow_studied: null,
      contacts: null,
      context_notes: null,
      audit_date: null,
      steps: [],
      tools: [],
      painPoints: [
        {
          id: "p",
          description: "Relances à la main",
          time_lost: 3,
          frequency: 3,
          ease: 3,
          lever: "temps",
        },
      ],
      ideas: [],
      files: [],
      volumePeriod: "mois",
      stages: [
        {
          id: "a",
          name: "Demande",
          volume: 120,
          lost: null,
          delay_days: 1,
          source: "donnees",
          is_bottleneck: false,
        },
        {
          id: "b",
          name: "Commande",
          volume: 60,
          lost: null,
          delay_days: null,
          source: null,
          is_bottleneck: false,
        },
      ],
      samples: [
        { activity: "ressaisie", note: "CRM" },
        { activity: "appel_utile", note: null },
      ],
    });
    expect(md).toContain("## Parcours sur la durée");
    expect(md).toContain("| 1 | Demande **(blocage)** | 120 | 60 (50 %) | 1 j | Données |");
    expect(md).toContain("Transformation de bout en bout : 50 %");
    expect(md).toContain("- Ressaisie : 50 % (1)");
    expect(md).toContain("| Priorité | Levier |");
    expect(md).toContain("| 27 | Temps |");
  });
});

describe("plusieurs flux par audit", () => {
  const step = (id: string, position: number, quick_note: string, tags: string[]) => ({
    id,
    position,
    quick_note,
    gesture: null,
    pain_points: null,
    tags,
  });
  const flows = [
    {
      id: "f1",
      kind: "direct" as const,
      name: "Accueil",
      steps: [
        step("s1", 1, "Recopie la fiche", ["ressaisie"]),
        step("s2", 2, "Tablette à l'accueil", ["idee"]),
        step("s3", 3, "Salue le client", []),
      ],
      stages: [],
      volumePeriod: "mois" as const,
      samples: [],
    },
    {
      id: "f2",
      kind: "parcours" as const,
      name: "Commande",
      steps: [],
      stages: [
        { id: "a", name: "Demande", volume: 100, lost: null, delay_days: 2, is_bottleneck: false },
        {
          id: "b",
          name: "Commande",
          volume: 40,
          lost: null,
          delay_days: null,
          is_bottleneck: false,
        },
      ],
      volumePeriod: "mois" as const,
      samples: [],
    },
    {
      id: "f3",
      kind: "journee" as const,
      name: "Prospection",
      steps: [],
      stages: [],
      volumePeriod: "mois" as const,
      samples: [
        "ressaisie",
        "ressaisie",
        "appel_utile",
        "pause",
        "attente",
        "appel_utile",
        "appel_utile",
        "appel_utile",
        "appel_utile",
        "appel_utile",
      ].map((activity) => ({ activity })),
    },
  ];

  it("fait remonter étiquettes, blocage et temps perdu, une seule fois", () => {
    const all = buildSuggestions(flows, new Set());
    expect(all.painPoints.map((p) => [p.ref, p.description, p.lever])).toEqual([
      ["step:s1", "Recopie la fiche (ressaisie)", "temps"],
      [
        "stage:a",
        "Blocage à l'étape « Demande » (60 perdus par mois, 2 j d'attente)",
        "transformation",
      ],
      ["sample:f3:ressaisie", "Ressaisie : 20 % de la journée relevée", "temps"],
    ]);
    expect(all.ideas).toEqual([
      { ref: "idea:s2", content: "Tablette à l'accueil", flowName: "Accueil" },
    ]);
    const rest = buildSuggestions(flows, new Set(["step:s1", "idea:s2", "stage:a"]));
    expect(rest.painPoints.map((p) => p.ref)).toEqual(["sample:f3:ressaisie"]);
    expect(rest.ideas).toEqual([]);
  });

  it("résume chaque flux pour sa carte", () => {
    expect(flowHighlights({ ...flows[0]!, validatedCount: 1 })).toEqual({
      meta: "3 étapes · 1 validée sur 3",
      alert: null,
      todo: "à mettre au propre",
    });
    expect(flowHighlights(flows[1]!)).toEqual({
      meta: "2 étapes · 40 % vont au bout",
      alert: "Ça bloque : Demande",
      todo: null,
    });
    expect(flowHighlights(flows[2]!).meta).toBe("10 relevés · 20 % de ressaisie");
  });

  it("donne à chaque flux sa partie dans le dossier", () => {
    const md = buildAuditDossier({
      client_name: "Menuiserie",
      sector: null,
      headcount: null,
      flow_studied: null,
      contacts: null,
      context_notes: null,
      audit_date: null,
      steps: [],
      tools: [],
      painPoints: [],
      ideas: [],
      files: [],
      flows: [
        {
          kind: "direct",
          name: "Relance des documents",
          zoomOf: "Documents demandés",
          steps: [
            {
              position: 1,
              actor: null,
              gesture: "Appelle le client",
              tool: null,
              data_in_out: null,
              duration: null,
              frequency: null,
              pain_points: null,
              workarounds: null,
            },
          ],
          stages: [],
          volumePeriod: "mois",
          samples: [],
        },
        {
          kind: "journee",
          name: "Prospection",
          steps: [],
          stages: [],
          volumePeriod: "mois",
          samples: [],
        },
      ],
    });
    expect(md).toContain("## 2. Les flux analysés");
    expect(md).toContain(
      "### Flux 1 — Relance des documents (observation en direct — zoom sur l'étape « Documents demandés »)",
    );
    expect(md).toContain("#### Étape 1 — Appelle le client");
    expect(md).toContain("### Flux 2 — Prospection (journée entière)");
    expect(md).toContain("_Aucun relevé._");
    expect(md).not.toContain("## 2. Le flux observé");
  });
});
