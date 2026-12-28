import { describe, expect, it } from "vitest";

import {
  addMonths,
  afterCall,
  buildAgenda,
  dueLabel,
  formatEuros,
  mockupCall,
  nextFollowup,
  nextForStage,
  parsePastedList,
  PORTFOLIO_KEYS,
  PORTFOLIOS,
  quoteFollowup,
  quoteLines,
  quoteText,
  quoteTotal,
  safeUrl,
  stageAfterAcceptedQuote,
  toWeekday,
  type DealState,
  checklistFor,
  compareDeals,
  isCheckKey,
  PORTFOLIOS as ALL,
  knownSpelling,
  parseDetails,
  readChecks,
  filterChoices,
} from "@/lib/domain/crm";

const THURSDAY = "2027-03-04";
const deal = (over: Partial<DealState> = {}): DealState => ({
  portfolio: "formation",
  stage: "a_appeler",
  status: "en_cours",
  followups: 0,
  ...over,
});
const none = { on: null, at: null };

describe("portefeuilles", () => {
  it("ont des étapes uniques et une étape de rendez-vous qui existe", () => {
    for (const key of PORTFOLIO_KEYS) {
      const keys = PORTFOLIOS[key].stages.map((s) => s.key);
      expect(new Set(keys).size).toBe(keys.length);
      expect(keys).toContain(PORTFOLIOS[key].meetingStage);
    }
  });
});

describe("dates", () => {
  it("reporte au lundi ce qui tombe le week-end", () => {
    expect(toWeekday("2027-03-06")).toBe("2027-03-08");
    expect(toWeekday("2027-03-07")).toBe("2027-03-08");
    expect(toWeekday("2027-03-08")).toBe("2027-03-08");
  });

  it("ajoute des mois sans déborder sur le mois suivant", () => {
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonths("2027-11-15", 3)).toBe("2028-02-15");
  });

  it("dit le retard, l'heure et le jour", () => {
    expect(dueLabel("2027-03-03", null, THURSDAY)).toBe("Retard 1 j");
    expect(dueLabel(THURSDAY, "10:00:00", THURSDAY)).toBe("À 10 h");
    expect(dueLabel(THURSDAY, null, THURSDAY)).toBe("Aujourd'hui");
    expect(dueLabel("2027-03-05", "14:30", THURSDAY)).toBe("Demain, 14 h 30");
  });
});

describe("relances", () => {
  it("suit le rythme jour 3, jour 7, jour 14, puis laisse souffler un mois", () => {
    const monday = "2027-03-01";
    const first = nextFollowup("formation", 0, monday);
    expect(first).toEqual({ label: "1re relance", on: "2027-03-04", at: null });
    const second = nextFollowup("formation", 1, first.on);
    expect(second.on).toBe("2027-03-08");
    expect(nextFollowup("formation", 2, second.on).on).toBe("2027-03-15");
    expect(nextFollowup("formation", 3, "2027-03-15").label).toBe("Reprendre contact");
  });

  it("sans réponse : garde l'étape et compte la relance", () => {
    const after = afterCall(deal(), "sans_reponse", THURSDAY, none);
    expect(after.stage).toBe("a_appeler");
    expect(after.followups).toBe(1);
    expect(after.next?.on).toBe("2027-03-08");
  });

  it("à rappeler : passe en « contacté » et remet les relances à zéro", () => {
    const after = afterCall(deal({ followups: 2 }), "a_rappeler", THURSDAY, {
      on: "2027-03-09",
      at: "10:00",
    });
    expect(after.stage).toBe("contacte");
    expect(after.followups).toBe(0);
    expect(after.next).toEqual({ label: "Rappeler", on: "2027-03-09", at: "10:00" });
  });

  it("à rappeler, pour un site : l'envoi de la maquette reste à faire", () => {
    const after = afterCall(deal({ portfolio: "sites" }), "a_rappeler", THURSDAY, none);
    expect(after.stage).toBe("a_appeler");
  });

  it("rendez-vous : avance l'étape, sans jamais reculer", () => {
    expect(afterCall(deal(), "rendez_vous", THURSDAY, none).stage).toBe("rendez_vous");
    expect(afterCall(deal({ stage: "proposition" }), "rendez_vous", THURSDAY, none).stage).toBe(
      "proposition",
    );
  });

  it("pas intéressé : classe en perdu et arrête les relances", () => {
    const after = afterCall(deal(), "pas_interesse", THURSDAY, none);
    expect(after.status).toBe("perdu");
    expect(after.next).toBeNull();
  });

  it("relance un devis 3 jours puis 7 jours après l'envoi", () => {
    expect(quoteFollowup("2027-03-01", "2027-03-01").on).toBe("2027-03-04");
    expect(quoteFollowup("2027-03-01", "2027-03-04").on).toBe("2027-03-08");
    expect(quoteFollowup("2027-03-01", "2027-03-20").on > "2027-03-20").toBe(true);
  });

  it("programme le point de suivi un mois après la vente", () => {
    expect(nextForStage("formation", "client", THURSDAY)?.on).toBe("2027-04-05");
    expect(nextForStage("formation", "contacte", THURSDAY)).toBeNull();
  });
});

describe("liste du jour", () => {
  const base = { portfolio: "ia" as const, status: "en_cours" as const, nextLabel: "Rappeler" };
  it("montre les retards, puis les heures convenues, puis le reste", () => {
    const items = buildAgenda(
      [
        { ...base, id: "libre", name: "Libre", nextOn: THURSDAY, nextAt: null },
        { ...base, id: "11h", name: "Onze", nextOn: THURSDAY, nextAt: "11:00:00" },
        { ...base, id: "9h", name: "Neuf", nextOn: THURSDAY, nextAt: "09:00:00" },
        { ...base, id: "retard", name: "Retard", nextOn: "2027-03-02", nextAt: null },
        { ...base, id: "demain", name: "Demain", nextOn: "2027-03-05", nextAt: null },
        { ...base, id: "perdu", name: "Perdu", status: "perdu", nextOn: THURSDAY, nextAt: null },
      ],
      [
        {
          id: "t",
          dealId: "x",
          portfolio: "ia",
          name: "Tâche",
          title: "Envoyer",
          dueOn: "2027-03-03",
        },
      ],
      THURSDAY,
    );
    expect(items.map((i) => i.name)).toEqual(["Retard", "Tâche", "Neuf", "Onze", "Libre"]);
    expect(items[0]?.late).toBe(true);
  });

  it("fait revenir un ancien client le jour prévu", () => {
    const items = buildAgenda(
      [{ ...base, id: "c", name: "Client", status: "client", nextOn: THURSDAY, nextAt: null }],
      [],
      THURSDAY,
    );
    expect(items).toHaveLength(1);
  });
});

describe("maquette de site", () => {
  it("se rappelle deux heures après l'envoi, ou le lendemain matin", () => {
    expect(mockupCall(new Date("2027-03-04T08:05:00Z"))).toMatchObject({
      on: THURSDAY,
      at: "11:05",
    });
    expect(mockupCall(new Date("2027-03-04T16:00:00Z"))).toMatchObject({
      on: "2027-03-05",
      at: "09:30",
    });
    expect(mockupCall(new Date("2027-03-05T16:30:00Z")).on).toBe("2027-03-08");
  });
});

describe("devis", () => {
  it("fait avancer le dossier quand il est accepté", () => {
    expect(stageAfterAcceptedQuote("formation", "rendez_vous")).toBe("journee");
    expect(stageAfterAcceptedQuote("formation", "proposition")).toBe("client");
    expect(stageAfterAcceptedQuote("ia", "pistes")).toBe("conception");
    expect(stageAfterAcceptedQuote("sites", "en_ligne")).toBeNull();
  });
  const options = [
    { title: "Devis préremplis", price: 3250, chosen: true },
    { title: "Relance des devis", price: 1950, chosen: false },
  ];
  it("reprend les pistes choisies et déduit l'audit", () => {
    const lines = quoteLines("ia", options, true);
    expect(lines).toHaveLength(2);
    expect(quoteTotal(lines)).toBe(2050);
  });
  it("ne descend jamais sous zéro", () => {
    expect(quoteTotal(quoteLines("ia", [{ title: "X", price: 500, chosen: true }], true))).toBe(0);
  });
  it("propose l'offre du portefeuille sinon", () => {
    expect(quoteLines("sites", [], false)).toEqual([{ label: "Site internet", amount: 500 }]);
    expect(quoteLines("caleido", [], false)).toEqual([]);
  });
  it("prépare un texte à recopier", () => {
    const text = quoteText({
      company: "Garage",
      contact: "Paul",
      address: null,
      city: "Royan",
      email: null,
      phone: null,
      lines: [{ label: "Site internet", amount: 500 }],
    });
    expect(text).toContain("Garage\nÀ l'attention de Paul\nRoyan");
    expect(text).toContain(`Total : ${formatEuros(500)} HT`);
  });
});

describe("liste collée", () => {
  it("reconnaît téléphone et email où qu'ils soient, et retire les doublons", () => {
    const rows = parsePastedList(
      "Entreprise ; Contact ; Téléphone\nGarage Pons ; Paul ; 05 46 00 00 00 ; Royan\nBelair\tcontact@belair.test\n\ngarage pons ; Autre",
    );
    expect(rows).toEqual([
      { name: "Garage Pons", contact: "Paul", phone: "05 46 00 00 00", email: null, city: "Royan" },
      { name: "Belair", contact: null, phone: null, email: "contact@belair.test", city: null },
    ]);
  });
});

describe("liens", () => {
  it("n'accepte que des adresses de site", () => {
    expect(safeUrl("exemple.fr")).toBe("https://exemple.fr/");
    expect(safeUrl("javascript:alert(1)")).toBeNull();
    expect(safeUrl("aucun")).toBeNull();
  });
});

describe("listes de prospects", () => {
  const deal = (nextOn: string | null, priority: number | null, reviews: number | null) => ({
    nextOn,
    priority,
    reviews,
  });
  it("met les dates d'abord, puis la priorité, puis les avis Google", () => {
    const dated = deal("2027-01-05", 3, 1);
    const first = deal(null, 1, 80);
    const second = deal(null, 1, 20);
    const none = deal(null, null, null);
    expect([none, second, dated, first].sort(compareDeals)).toEqual([dated, first, second, none]);
  });
  it("liste chaque activité une seule fois, dans l'ordre", () => {
    expect(filterChoices(["Peintres", null, "Garages", "Peintres", ""])).toEqual([
      "Garages",
      "Peintres",
    ]);
  });
});

describe("points à aborder", () => {
  it("montre la liste du moment, à chaque étape d'un site", () => {
    for (const stage of ALL.sites.stages) expect(checklistFor("sites", stage.key)).not.toBeNull();
    expect(checklistFor("sites", "a_appeler")?.title).toBe("Premier appel");
    expect(checklistFor("ia", "contacte")?.title).toBe("Premier appel");
    expect(checklistFor("ia", "installee")).toBeNull();
  });
  it("n'a pas deux points avec la même clé", () => {
    for (const portfolio of Object.values(ALL)) {
      const lists = portfolio.checklists ?? [];
      expect(lists.length).toBeGreaterThan(1);
      const keys = lists.flatMap((c) => c.items.map((i) => i.key));
      expect(new Set(keys).size).toBe(keys.length);
      // Chaque liste vise des étapes qui existent, une seule fois.
      const stages = lists.flatMap((c) => c.stages);
      expect(new Set(stages).size).toBe(stages.length);
      for (const stage of stages) expect(portfolio.stages.map((s) => s.key)).toContain(stage);
    }
    expect(isCheckKey("sites", "gerant")).toBe(true);
    expect(isCheckKey("sites", "autre")).toBe(false);
  });
  it("ignore ce qui est mal formé", () => {
    expect(readChecks({ constat: "x" })).toEqual({});
    expect(readChecks({ points: { gerant: { done: true, answer: "Paul" }, x: 3 } })).toEqual({
      gerant: { done: true, answer: "Paul" },
    });
  });
});

describe("informations propres à l'activité", () => {
  const from = (values: Record<string, string>) => (key: string) => values[key] ?? "";
  it("ne garde que les champs du portefeuille, sans les vides", () => {
    expect(
      parseDetails("formation", from({ marques: " Renault ", groupe: "", maquette: "x.fr" })),
    ).toEqual({ details: { marques: "Renault" }, errors: {} });
  });
  it("signale un nombre ou un lien mal écrit", () => {
    const { details, errors } = parseDetails(
      "sites",
      from({ priorite: "haute", note_google: "4,8", maquette: "pas un lien" }),
    );
    expect(details).toEqual({ note_google: "4,8" });
    expect(Object.keys(errors).sort()).toEqual(["maquette", "priorite"]);
  });
});

describe("valeurs déjà utilisées", () => {
  it("reprend l'écriture existante", () => {
    expect(knownSpelling(" ROYAN ", ["Bordeaux", "Royan"])).toBe("Royan");
    expect(knownSpelling("negociant vo", ["Négociant VO"])).toBe("Négociant VO");
    expect(knownSpelling("Saintes", ["Bordeaux", "Royan"])).toBe("Saintes");
  });
  it("s'applique aux champs à menu déroulant", () => {
    const read = (key: string) => (key === "zone" ? "royan" : "");
    expect(parseDetails("sites", read, { zone: ["Royan"] }).details).toEqual({ zone: "Royan" });
  });
});
