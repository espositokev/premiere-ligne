import { describe, expect, it } from "vitest";

import {
  analysisResultSchema,
  audioExpired,
  audioExtension,
  buildCallAnalysisPrompt,
  CALL_ANALYSIS_SYSTEM,
  sanitizeAnalysis,
  simulateAnalysis,
  type MatrixSkill,
} from "@/lib/domain/call-analysis";

const skills: MatrixSkill[] = [
  { id: "s1", name: "Questionner", statement: null, competencyName: "Découverte" },
  { id: "s2", name: "Reformuler", statement: "Redire le besoin", competencyName: "Découverte" },
];

describe("analyse d'appels", () => {
  it("le prompt contient la matrice avec ses identifiants et la transcription", () => {
    const prompt = buildCallAnalysisPrompt({
      organizationName: "Garage",
      repFirstName: "Léo",
      skills,
      transcript: "Bonjour madame",
    });
    expect(prompt).toContain("s2 | Découverte › Reformuler — Redire le besoin");
    expect(prompt).toContain("Bonjour madame");
  });

  it("interdit de juger les émotions et le ton (IA Act)", () => {
    expect(CALL_ANALYSIS_SYSTEM).toContain("N'évalue jamais les émotions");
    expect(CALL_ANALYSIS_SYSTEM).toContain("PROPOSITION");
  });

  it("écarte ce qui ne porte pas sur la matrice et garde 3 + 3 au plus", () => {
    const result = analysisResultSchema.parse({
      summary: "Appel",
      strengths: ["s1", "s2", "s1", "s2", "inconnu"].map((id) => ({
        skill_id: id,
        title: "Point",
        evidence: "« phrase »",
      })),
      improvements: [{ skill_id: "inconnu", title: "x", why: "y", advice: "z" }],
      scores: [
        { skill_id: "s1", score: 3, justification: "ok" },
        { skill_id: "s1", score: 1, justification: "doublon" },
        { skill_id: "hors-matrice", score: 4, justification: "?" },
      ],
    });
    const clean = sanitizeAnalysis(result, new Set(["s1", "s2"]));
    expect(clean.strengths).toHaveLength(3);
    expect(clean.improvements).toHaveLength(0);
    expect(clean.scores).toEqual([{ skill_id: "s1", score: 3, justification: "ok" }]);
  });

  it("refuse une note hors de l'échelle 0 à 4", () => {
    expect(
      analysisResultSchema.safeParse({
        summary: "x",
        strengths: [],
        improvements: [],
        scores: [{ skill_id: "s1", score: 5, justification: "x" }],
      }).success,
    ).toBe(false);
  });

  it("la simulation ne cite que des compétences de la matrice", () => {
    const result = simulateAnalysis(skills);
    const ids = new Set(skills.map((s) => s.id));
    expect(result.strengths.length).toBeGreaterThan(0);
    expect(result.scores.every((s) => ids.has(s.skill_id))).toBe(true);
  });

  it("reconnaît les formats audio et la durée de conservation", () => {
    expect(audioExtension("audio/mpeg")).toBe("mp3");
    expect(audioExtension("application/pdf")).toBeNull();
    const now = new Date("2026-12-31T12:00:00Z");
    expect(audioExpired("2026-11-30T12:00:00Z", now)).toBe(true);
    expect(audioExpired("2026-12-15T12:00:00Z", now)).toBe(false);
  });
});
