import "server-only";

import { DEFAULT_DOJO_INSTRUCTIONS, type DojoInstructions } from "@/lib/ai/dojo-generator";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

/**
 * Consignes en vigueur pour la génération de Dojos : la version la plus récente enregistrée
 * par le super admin, sinon les consignes d'origine.
 * Lecture avec la clé serveur : appelée uniquement après contrôle des droits de l'utilisateur
 * (génération lancée par un manager ou un responsable avec une option IA active).
 */
export async function loadDojoInstructions(): Promise<DojoInstructions> {
  const db = createServiceClient();
  const { data: version } = await db
    .from("ai_instruction_versions")
    .select("method, example_library_dojo_id")
    .eq("kind", "dojo")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!version) return DEFAULT_DOJO_INSTRUCTIONS;

  let example = DEFAULT_DOJO_INSTRUCTIONS.example;
  if (version.example_library_dojo_id) {
    const { data: dojo } = await db
      .from("library_dojos")
      .select("title, content")
      .eq("id", version.example_library_dojo_id)
      .maybeSingle();
    if (dojo) example = { title: dojo.title, content: dojo.content };
  }
  return { method: version.method, example };
}

export type InstructionVersion = {
  id: string;
  method: string;
  exampleLibraryDojoId: string | null;
  exampleTitle: string | null;
  note: string | null;
  authorName: string | null;
  createdAt: string;
};

/** Historique des consignes (super admin, par la RLS), la plus récente en premier. */
export async function listDojoInstructionVersions(): Promise<InstructionVersion[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ai_instruction_versions")
    .select(
      "id, method, example_library_dojo_id, note, created_at, library_dojos(title), profiles(first_name, last_name)",
    )
    .eq("kind", "dojo")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  return (data ?? []).map((v) => ({
    id: v.id,
    method: v.method,
    exampleLibraryDojoId: v.example_library_dojo_id,
    exampleTitle: v.library_dojos?.title ?? null,
    note: v.note,
    authorName: v.profiles ? `${v.profiles.first_name} ${v.profiles.last_name}` : null,
    createdAt: v.created_at,
  }));
}

export async function listLibraryDojoTitles(): Promise<{ id: string; title: string }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("library_dojos").select("id, title").order("title");
  if (error) throw error;
  return data ?? [];
}
