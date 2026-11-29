import "server-only";

/**
 * Mode simulation des fonctions IA (développement et tests automatiques) :
 * aucune requête vers Mistral ou Anthropic, un résultat d'exemple est renvoyé.
 * Jamais actif en production, même si la variable est présente par erreur.
 */
export function aiSimulation(): boolean {
  return process.env.PL_AI_SIMULATION === "1" && process.env.VERCEL_ENV !== "production";
}
