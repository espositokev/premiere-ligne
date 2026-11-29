"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { DOJO_METHOD } from "@/lib/ai/dojo-generator";
import { audit } from "@/lib/audit";
import { requireSuperAdmin } from "@/lib/auth/current-user";
import { formError, formSuccess, UNEXPECTED_ERROR, type FormState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";
import { fieldErrors, uuidSchema } from "@/lib/validation/schemas";

const saveSchema = z.object({
  method: z
    .string()
    .trim()
    .min(50, "Les consignes doivent faire au moins 50 caractères")
    .max(20000, "20 000 caractères maximum"),
  example_library_dojo_id: uuidSchema
    .or(z.literal("").transform(() => null))
    .pipe(uuidSchema.nullable()),
  note: z
    .string()
    .trim()
    .max(200, "200 caractères maximum")
    .transform((v) => v || null),
});

async function insertVersion(
  userId: string,
  values: { method: string; example_library_dojo_id: string | null; note: string | null },
): Promise<FormState | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ai_instruction_versions")
    .insert({ ...values, created_by: userId })
    .select("id")
    .single();
  if (error || !data) {
    console.error("[consignes IA]", error?.message);
    return formError(UNEXPECTED_ERROR);
  }
  await audit({
    action: "ai_instructions.updated",
    actorUserId: userId,
    targetType: "ai_instructions",
    targetId: data.id,
    details: { note: values.note },
  });
  revalidatePath("/admin/consignes-ia");
  return null;
}

/** Enregistre une nouvelle version des consignes de génération des Dojos. */
export async function saveDojoInstructions(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireSuperAdmin();
  const parsed = saveSchema.safeParse({
    method: formData.get("method"),
    example_library_dojo_id: formData.get("example_library_dojo_id") ?? "",
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) return formError("Vérifiez les champs indiqués.", fieldErrors(parsed.error));
  const failed = await insertVersion(user.id, parsed.data);
  return failed ?? formSuccess("Consignes enregistrées : les prochains Dojos les suivront");
}

/** Revient à une version précédente : elle est recopiée comme nouvelle version. */
export async function restoreDojoInstructions(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireSuperAdmin();
  const id = formData.get("id");
  const supabase = await createClient();

  if (id === "origine") {
    const failed = await insertVersion(user.id, {
      method: DOJO_METHOD,
      example_library_dojo_id: null,
      note: "Retour aux consignes d'origine",
    });
    return failed ?? formSuccess("Consignes d'origine rétablies");
  }

  const parsedId = uuidSchema.safeParse(id);
  if (!parsedId.success) return formError("Demande invalide.");
  const { data: version } = await supabase
    .from("ai_instruction_versions")
    .select("method, example_library_dojo_id, created_at")
    .eq("id", parsedId.data)
    .maybeSingle();
  if (!version) return formError("Version introuvable.");
  const date = new Date(version.created_at).toLocaleDateString("fr-FR", {
    timeZone: "Europe/Paris",
  });
  const failed = await insertVersion(user.id, {
    method: version.method,
    example_library_dojo_id: version.example_library_dojo_id,
    note: `Retour à la version du ${date}`,
  });
  return failed ?? formSuccess("Version rétablie");
}
