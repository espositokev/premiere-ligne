import "server-only";

import { SIMULATED_TRANSCRIPT } from "@/lib/domain/call-analysis";

import { aiSimulation } from "./simulation";

export type TranscriptionResult =
  { ok: true; transcript: string; durationSeconds: number | null } | { ok: false; error: string };

export function transcriptionAvailable(): boolean {
  return aiSimulation() || Boolean(process.env.MISTRAL_API_KEY);
}

type MistralSegment = { text: string; speaker_id?: string | number | null; end?: number };
type MistralResponse = {
  text?: string;
  segments?: MistralSegment[];
  usage?: { prompt_audio_seconds?: number };
};

/** Met en forme les segments par intervenant : « Intervenant 1 : … ». */
export function formatSegments(segments: MistralSegment[]): string {
  const names = new Map<string, string>();
  const lines: string[] = [];
  for (const segment of segments) {
    const words = segment.text.trim();
    if (!words) continue;
    const key =
      segment.speaker_id === undefined || segment.speaker_id === null
        ? ""
        : String(segment.speaker_id);
    if (key && !names.has(key)) names.set(key, `Intervenant ${names.size + 1}`);
    const label = key ? names.get(key) : null;
    const last = lines.length - 1;
    if (label && last >= 0 && lines[last]?.startsWith(`${label} :`)) {
      lines[last] = `${lines[last]} ${words}`;
    } else {
      lines.push(label ? `${label} : ${words}` : words);
    }
  }
  return lines.join("\n");
}

/**
 * Transcrit un fichier audio avec Mistral (Voxtral), à partir d'un lien signé de courte durée.
 * Les intervenants sont séparés pour que l'analyse distingue le commercial du client.
 */
export async function transcribeAudio(fileUrl: string): Promise<TranscriptionResult> {
  if (aiSimulation()) return { ok: true, transcript: SIMULATED_TRANSCRIPT, durationSeconds: 95 };
  const apiKey = process.env.MISTRAL_API_KEY;
  if (!apiKey) return { ok: false, error: "La transcription n'est pas encore configurée." };

  const form = new FormData();
  form.set("model", process.env.MISTRAL_TRANSCRIPTION_MODEL ?? "voxtral-mini-latest");
  form.set("file_url", fileUrl);
  form.set("diarize", "true");
  form.set("timestamp_granularities", "segment");

  try {
    const response = await fetch("https://api.mistral.ai/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
      signal: AbortSignal.timeout(240_000),
    });
    if (!response.ok) {
      console.error("[transcription]", response.status, (await response.text()).slice(0, 300));
      return { ok: false, error: "La transcription a échoué. Réessayez dans quelques minutes." };
    }
    const data = (await response.json()) as MistralResponse;
    const transcript = data.segments?.length
      ? formatSegments(data.segments)
      : (data.text ?? "").trim();
    if (transcript.length < 20) {
      return { ok: false, error: "L'enregistrement est trop court ou inaudible." };
    }
    const lastEnd = data.segments?.at(-1)?.end;
    const durationSeconds =
      data.usage?.prompt_audio_seconds ?? (lastEnd ? Math.round(lastEnd) : null);
    return { ok: true, transcript: transcript.slice(0, 200_000), durationSeconds };
  } catch (error) {
    console.error("[transcription]", error);
    return { ok: false, error: "La transcription a échoué. Réessayez dans quelques minutes." };
  }
}
