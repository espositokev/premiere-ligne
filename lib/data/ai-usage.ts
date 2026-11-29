import "server-only";

import { now } from "@/lib/clock";
import { checkAiAccess, currentMonthStart, type AiAccess } from "@/lib/domain/ai-plan";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import type { AiPlan, AiUsageKind } from "@/lib/supabase/types";

export type AiOverview = {
  plan: AiPlan;
  usage: Record<AiUsageKind, number>;
};

/**
 * Option IA de l'entreprise et usage du mois en cours (heure de Paris).
 * L'option se lit avec les droits de l'utilisateur (il doit appartenir à l'entreprise) ; le
 * compteur, avec la clé serveur, car un commercial qui envoie son appel ne lit pas l'usage.
 */
export async function loadAiOverview(organizationId: string): Promise<AiOverview> {
  const supabase = await createClient();
  const since = currentMonthStart(now());
  const { data: org } = await supabase
    .from("organizations")
    .select("ai_plan")
    .eq("id", organizationId)
    .maybeSingle();
  if (!org) return { plan: "aucune", usage: { dojo: 0, analyse_appel: 0 } };
  const [{ data: rows }] = await Promise.all([
    createServiceClient()
      .from("ai_usage")
      .select("kind")
      .eq("organization_id", organizationId)
      .gte("created_at", since),
  ]);
  const usage: Record<AiUsageKind, number> = { dojo: 0, analyse_appel: 0 };
  for (const row of rows ?? []) usage[row.kind] += 1;
  return { plan: org.ai_plan, usage };
}

export async function loadAiAccess(
  organizationId: string,
  kind: AiUsageKind,
): Promise<AiAccess & { plan: AiPlan }> {
  const overview = await loadAiOverview(organizationId);
  return { ...checkAiAccess(overview.plan, kind, overview.usage[kind]), plan: overview.plan };
}

/**
 * Note une utilisation, après une génération ou un lancement réussi. Écrit avec la clé serveur :
 * l'appelant a déjà vérifié les droits (rôle, option, quota) de l'utilisateur réel.
 */
export async function recordAiUsage(
  organizationId: string,
  kind: AiUsageKind,
  userId: string,
): Promise<void> {
  const { error } = await createServiceClient()
    .from("ai_usage")
    .insert({ organization_id: organizationId, kind, user_id: userId });
  if (error) console.error("[ia] usage", error.message);
}
