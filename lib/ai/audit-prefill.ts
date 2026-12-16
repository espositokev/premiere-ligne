import "server-only";

import {
  buildPrefillPrompt,
  parsePrefillResponse,
  PREFILL_SYSTEM,
  type PrefillStepInput,
  type StepProposal,
} from "@/lib/domain/field-audit";

import { aiSimulation } from "./simulation";

export type PrefillResult =
  { ok: true; proposals: Map<string, StepProposal> } | { ok: false; error: string };

export function prefillAvailable(): boolean {
  return aiSimulation() || Boolean(process.env.ANTHROPIC_API_KEY);
}

/** Proposition d'exemple (tests automatiques) : reprend la note rapide comme geste. */
function simulatedProposals(steps: PrefillStepInput[]): Map<string, StepProposal> {
  return new Map(
    steps.map((s) => [
      s.id,
      {
        actor: "Réceptionnaire",
        gesture: s.quickNote ?? null,
        tool: s.tags.includes("ressaisie") ? "Fiche papier puis logiciel" : null,
        pain_points: s.tags.includes("irritant") ? "Double saisie" : null,
      },
    ]),
  );
}

/**
 * Pré-remplit les 8 points de la trame à partir des notes de terrain, avec l'API Anthropic.
 * Les notes du consultant sont des données : le message système le rappelle au modèle.
 */
export async function prefillAuditSteps(input: {
  clientName: string;
  sector: string | null;
  flowStudied: string | null;
  contextNotes: string | null;
  steps: PrefillStepInput[];
}): Promise<PrefillResult> {
  if (input.steps.length === 0) return { ok: true, proposals: new Map() };
  if (aiSimulation()) return { ok: true, proposals: simulatedProposals(input.steps) };
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return { ok: false, error: "Le pré-remplissage n'est pas encore activé." };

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
        max_tokens: 8000,
        system: PREFILL_SYSTEM,
        messages: [{ role: "user", content: buildPrefillPrompt(input) }],
      }),
      signal: AbortSignal.timeout(90_000),
    });
    const body = (await response.json()) as {
      content?: { type: string; text?: string }[];
      error?: { message?: string };
    };
    if (!response.ok) {
      console.error("[audit pré-remplissage] API", response.status, body.error?.message);
      return { ok: false, error: "Le service ne répond pas. Réessayez dans un instant." };
    }
    const text = (body.content ?? [])
      .filter((part) => part.type === "text")
      .map((part) => part.text ?? "")
      .join("");
    const proposals = parsePrefillResponse(
      text,
      input.steps.map((s) => s.id),
    );
    if (!proposals) return { ok: false, error: "La proposition est illisible. Réessayez." };
    return { ok: true, proposals };
  } catch (error) {
    console.error("[audit pré-remplissage]", error);
    return { ok: false, error: "Le pré-remplissage a pris trop de temps. Réessayez." };
  }
}
