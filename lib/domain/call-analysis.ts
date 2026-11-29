import { z } from "zod";

/** Analyse d'appels (Pack IA). Règles pures, testées. */

export type CallAnalysisStatus = "envoi" | "en_cours" | "a_valider" | "validee" | "echec";
export type ScoreDecision = "proposee" | "acceptee" | "ecartee";

export const CALL_STATUS_LABELS: Record<CallAnalysisStatus, string> = {
  envoi: "Envoi du fichier",
  en_cours: "Analyse en cours",
  a_valider: "À débriefer",
  validee: "Validé",
  echec: "Échec",
};

/** Le fichier audio est supprimé à la validation, et au plus tard après ce délai. */
export const AUDIO_RETENTION_DAYS = 30;
export const MAX_AUDIO_BYTES = 100 * 1024 * 1024;
export const MAX_AUDIO_MINUTES = 60;

export const AUDIO_EXTENSIONS: Record<string, string> = {
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/m4a": "m4a",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/aac": "aac",
  "audio/3gpp": "3gp",
  "video/mp4": "mp4",
};

export function audioExtension(mimeType: string): string | null {
  return AUDIO_EXTENSIONS[mimeType.toLowerCase()] ?? null;
}

export function audioExpired(createdAt: string, now: Date): boolean {
  return now.getTime() - new Date(createdAt).getTime() > AUDIO_RETENTION_DAYS * 24 * 3600 * 1000;
}

const text = (max: number) => z.string().trim().min(1).max(max);

export const analysisResultSchema = z.object({
  summary: text(1500),
  strengths: z
    .array(z.object({ skill_id: z.string(), title: text(160), evidence: text(500) }))
    .max(5),
  improvements: z
    .array(z.object({ skill_id: z.string(), title: text(160), why: text(600), advice: text(600) }))
    .max(5),
  scores: z
    .array(
      z.object({
        skill_id: z.string(),
        score: z.number().int().min(0).max(4),
        justification: text(600),
      }),
    )
    .max(30),
});

export type AnalysisResult = z.infer<typeof analysisResultSchema>;
export type Strength = AnalysisResult["strengths"][number];
export type Improvement = AnalysisResult["improvements"][number];

/**
 * Garde seulement ce qui porte sur une sous-compétence de la matrice de l'entreprise,
 * 3 points forts et 3 axes au plus, une note par sous-compétence.
 */
export function sanitizeAnalysis(result: AnalysisResult, skillIds: Set<string>): AnalysisResult {
  const seen = new Set<string>();
  return {
    summary: result.summary,
    strengths: result.strengths.filter((s) => skillIds.has(s.skill_id)).slice(0, 3),
    improvements: result.improvements.filter((s) => skillIds.has(s.skill_id)).slice(0, 3),
    scores: result.scores.filter((s) => {
      if (!skillIds.has(s.skill_id) || seen.has(s.skill_id)) return false;
      seen.add(s.skill_id);
      return true;
    }),
  };
}

export type MatrixSkill = {
  id: string;
  name: string;
  statement: string | null;
  competencyName: string;
};

export const CALL_ANALYSIS_SYSTEM = `Tu es coach commercial pour Première Ligne. Tu analyses la transcription d'un appel ou d'un rendez-vous d'un commercial avec un client, au regard de la matrice de compétences de son entreprise. Ton analyse est une PROPOSITION pour son manager, qui la valide ou la corrige.

Règles absolues :
1. Appuie-toi uniquement sur ce qui est dit dans la transcription. Chaque point fort cite une courte phrase de l'appel (25 mots au plus) comme preuve.
2. Juge uniquement les compétences de la matrice fournie, en utilisant leurs identifiants exacts. Ne note que les sous-compétences réellement observables dans cet appel.
3. N'évalue jamais les émotions, l'humeur, le stress, le ton de voix, la personnalité ou l'état de santé de qui que ce soit. Tu décris des gestes commerciaux, pas des personnes.
4. Exactement 3 points forts et 3 axes de travail quand l'appel le permet, sinon moins. Chaque axe dit pourquoi c'est important et donne un conseil concret pour le prochain client.
5. Les notes vont de 0 (non acquis) à 4 (maîtrisé). Sois exigeant mais juste ; un seul appel ne suffit pas pour mettre 4 sans preuve claire.
6. Écris en français, au vouvoiement du manager, sans jargon, de façon bienveillante et directe.
7. Réponds uniquement par un objet JSON, sans texte autour.`;

export function buildCallAnalysisPrompt(input: {
  organizationName: string;
  repFirstName: string;
  skills: MatrixSkill[];
  transcript: string;
}): string {
  const matrix = input.skills
    .map(
      (s) => `- ${s.id} | ${s.competencyName} › ${s.name}${s.statement ? ` — ${s.statement}` : ""}`,
    )
    .join("\n");
  return `Entreprise : ${input.organizationName}
Commercial : ${input.repFirstName}

Matrice de compétences (identifiant | compétence › sous-compétence) :
${matrix}

Transcription de l'appel :
"""
${input.transcript}
"""

Réponds par un objet JSON de cette forme :
{
  "summary": "2 ou 3 phrases : le contexte de l'appel et son issue",
  "strengths": [{ "skill_id": "...", "title": "...", "evidence": "phrase citée" }],
  "improvements": [{ "skill_id": "...", "title": "...", "why": "...", "advice": "..." }],
  "scores": [{ "skill_id": "...", "score": 0, "justification": "..." }]
}`;
}

/** Analyse simulée (développement et tests, sans clé d'API). */
export function simulateAnalysis(skills: MatrixSkill[]): AnalysisResult {
  const pick = (index: number) => skills[index % Math.max(skills.length, 1)];
  const strengths = [0, 1, 2].flatMap((i) => {
    const skill = pick(i);
    return skill
      ? [
          {
            skill_id: skill.id,
            title: `${skill.name} : bien engagé`,
            evidence: "« Qu'est-ce qui compte le plus pour vous dans ce projet ? »",
          },
        ]
      : [];
  });
  const improvements = [3, 4, 5].flatMap((i) => {
    const skill = pick(i);
    return skill
      ? [
          {
            skill_id: skill.id,
            title: `${skill.name} : à approfondir`,
            why: "Le client a laissé passer un signal sans qu'il soit exploité.",
            advice: "Au prochain client, reformulez son besoin avant de présenter le produit.",
          },
        ]
      : [];
  });
  const scores = [0, 1, 2, 3, 4, 5].flatMap((i) => {
    const skill = pick(i);
    return skill
      ? [{ skill_id: skill.id, score: i < 3 ? 3 : 1, justification: "Observé pendant l'appel." }]
      : [];
  });
  return sanitizeAnalysis(
    {
      summary:
        "Appel de découverte avec un client qui cherche un véhicule familial. Le rendez-vous d'essai est fixé, sans engagement sur le financement.",
      strengths,
      improvements,
      scores,
    },
    new Set(skills.map((s) => s.id)),
  );
}

export const SIMULATED_TRANSCRIPT = `Commercial : Bonjour, merci d'avoir pris le temps de passer. Qu'est-ce qui compte le plus pour vous dans ce projet ?
Client : On attend un deuxième enfant, il nous faut plus de place, et je fais beaucoup d'autoroute.
Commercial : D'accord. Vous roulez combien de kilomètres par an à peu près ?
Client : Autour de 25 000.
Commercial : Alors je vous propose de regarder nos breaks, ils ont un grand coffre et consomment peu.
Client : Et pour le financement, vous faites quoi ?
Commercial : On a plusieurs solutions, on en parlera après l'essai. Samedi matin, ça vous irait ?
Client : Oui, samedi 10 heures.`;

export function formatDuration(seconds: number | null): string | null {
  if (seconds === null) return null;
  const minutes = Math.round(seconds / 60);
  return minutes < 1 ? "moins d'une minute" : `${minutes} min`;
}
