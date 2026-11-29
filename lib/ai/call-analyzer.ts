import "server-only";

import {
  analysisResultSchema,
  buildCallAnalysisPrompt,
  CALL_ANALYSIS_SYSTEM,
  sanitizeAnalysis,
  simulateAnalysis,
  type AnalysisResult,
  type MatrixSkill,
} from "@/lib/domain/call-analysis";

import { extractJson } from "./dojo-generator";
import { aiSimulation } from "./simulation";

export type CallAnalysisResult =
  { ok: true; result: AnalysisResult } | { ok: false; error: string };

export function callAnalysisAvailable(): boolean {
  return aiSimulation() || Boolean(process.env.ANTHROPIC_API_KEY);
}

/** Analyse la transcription selon la matrice de l'entreprise (proposition pour le manager). */
export async function analyzeCall(input: {
  organizationName: string;
  repFirstName: string;
  skills: MatrixSkill[];
  transcript: string;
}): Promise<CallAnalysisResult> {
  if (input.skills.length === 0) {
    return { ok: false, error: "La matrice de l'entreprise n'a pas encore de compétences." };
  }
  if (aiSimulation()) return { ok: true, result: simulateAnalysis(input.skills) };
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return { ok: false, error: "L'analyse n'est pas encore configurée." };

  try {
    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL ?? "claude-sonnet-5-5",
        max_tokens: 4000,
        system: CALL_ANALYSIS_SYSTEM,
        messages: [{ role: "user", content: buildCallAnalysisPrompt(input) }],
      }),
      signal: AbortSignal.timeout(120_000),
    });
    if (!response.ok) {
      console.error("[analyse appel]", response.status, (await response.text()).slice(0, 300));
      return { ok: false, error: "L'analyse a échoué. Réessayez dans quelques minutes." };
    }
    const data = (await response.json()) as { content?: { type: string; text?: string }[] };
    const text = data.content?.find((c) => c.type === "text")?.text ?? "";
    const parsed = analysisResultSchema.safeParse(extractJson(text));
    if (!parsed.success) {
      console.error("[analyse appel] réponse invalide", parsed.error.message);
      return { ok: false, error: "L'analyse n'a pas abouti. Réessayez." };
    }
    return {
      ok: true,
      result: sanitizeAnalysis(parsed.data, new Set(input.skills.map((s) => s.id))),
    };
  } catch (error) {
    console.error("[analyse appel]", error);
    return { ok: false, error: "L'analyse a échoué. Réessayez dans quelques minutes." };
  }
}
