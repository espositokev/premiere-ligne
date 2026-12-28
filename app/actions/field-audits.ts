"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { prefillAuditSteps, prefillAvailable } from "@/lib/ai/audit-prefill";
import { transcribeAudio } from "@/lib/ai/transcription";
import { audit } from "@/lib/audit";
import { requireSuperAdmin } from "@/lib/auth/current-user";
import { AUDITS_BUCKET, ensureAuditsBucket } from "@/lib/data/field-audits";
import {
  AUDIT_FILE_MAX_BYTES,
  AUDIT_FILE_TYPES,
  isFlowKind,
  isSampleActivity,
  isStepTag,
  type FlowKind,
  mergeProposal,
  type SampleActivity,
  STEP_FIELDS,
  stepDurations,
  toggleTag,
} from "@/lib/domain/field-audit";
import { formError, formSuccess, UNEXPECTED_ERROR, type FormState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { fieldErrors, uuidSchema } from "@/lib/validation/schemas";

/** Résultat d'un enregistrement automatique (champ quitté, note choisie). */
export type SaveResult = { ok: true } | { ok: false; message: string };

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `${max} caractères maximum`)
    .transform((v) => v || null);

const dateOrNull = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Date invalide")
  .transform((v) => v || null);

const score = z.coerce.number().int().min(1, "Note de 1 à 5").max(5, "Note de 1 à 5");
const feasibility = z.enum(["oui", "non", "a_verifier"]);

/** Nombre facultatif (virgule française acceptée), positif ou nul. */
const optionalNumber = z
  .string()
  .trim()
  .transform((v) => v.replace(/\s/g, "").replace(",", "."))
  .refine((v) => v === "" || (/^\d+(\.\d+)?$/.test(v) && Number(v) <= 1e9), "Un nombre positif")
  .transform((v) => (v === "" ? null : Number(v)));

const emptyToNull = <T extends readonly [string, ...string[]]>(values: T) =>
  z
    .enum(["", ...values] as unknown as readonly [string, ...string[]])
    .transform((v) => (v === "" ? null : (v as T[number])));

/**
 * Champs modifiables un par un (enregistrement automatique), par table.
 * Toute autre colonne est refusée : on ne laisse jamais le navigateur choisir ce qu'il écrit.
 */
const EDITABLE = {
  field_audits: {
    client_name: z
      .string()
      .trim()
      .min(1, "Le nom du client est obligatoire")
      .max(120, "120 caractères maximum"),
    sector: optionalText(120),
    headcount: optionalText(60),
    flow_studied: optionalText(300),
    contacts: optionalText(2000),
    context_notes: optionalText(4000),
    audit_date: dateOrNull,
    volume_period: z.enum(["jour", "semaine", "mois"]),
    sample_interval_minutes: z.coerce.number().int().min(5).max(60),
  },
  field_audit_flows: {
    name: z.string().trim().min(1, "Nommez le flux").max(120, "120 caractères maximum"),
    volume_period: z.enum(["jour", "semaine", "mois"]),
    sample_interval_minutes: z.coerce.number().int().min(5).max(60),
  },
  field_audit_stages: {
    name: z.string().trim().min(1, "Nommez l'étape").max(120, "120 caractères maximum"),
    volume: optionalNumber,
    lost: optionalNumber,
    delay_days: optionalNumber,
    source: emptyToNull(["observe", "entretien", "donnees"] as const),
    notes: optionalText(2000),
  },
  field_audit_steps: {
    quick_note: optionalText(1000),
    actor: optionalText(120),
    gesture: optionalText(2000),
    tool: optionalText(200),
    data_in_out: optionalText(2000),
    duration: optionalText(60),
    frequency: optionalText(60),
    pain_points: optionalText(2000),
    workarounds: optionalText(2000),
  },
  field_audit_tools: {
    name: z
      .string()
      .trim()
      .min(1, "Le nom de l'outil est obligatoire")
      .max(120, "120 caractères maximum"),
    used_by: optionalText(200),
    data_held: optionalText(1000),
    export_possible: feasibility,
    connection_possible: feasibility,
    notes: optionalText(1000),
  },
  field_audit_pain_points: {
    description: z
      .string()
      .trim()
      .min(1, "Décrivez l'irritant")
      .max(1000, "1 000 caractères maximum"),
    time_lost: score,
    frequency: score,
    ease: score,
    lever: emptyToNull(["temps", "volume", "transformation"] as const),
  },
  field_audit_ideas: {
    content: z.string().trim().min(1, "L'idée est vide").max(2000, "2 000 caractères maximum"),
  },
  field_audit_files: {
    caption: optionalText(300),
  },
} as const;

type EditableTable = keyof typeof EDITABLE;

function revalidateAudit(auditId?: string) {
  revalidatePath("/admin/audits");
  // « layout » : la page de l'audit et toutes celles de ses flux.
  if (auditId) revalidatePath(`/admin/audits/${auditId}`, "layout");
}

/** Le flux et son audit, après contrôle qu'il existe (les droits sont vérifiés par la base). */
async function getFlow(flowId: unknown) {
  const id = uuidSchema.safeParse(flowId);
  if (!id.success) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("field_audit_flows")
    .select("id, audit_id, kind, stage_id, name")
    .eq("id", id.data)
    .maybeSingle();
  return data;
}

function flowHref(auditId: string, flowId: string, kind: string): string {
  const base = `/admin/audits/${auditId}/flux/${flowId}`;
  if (kind === "direct") return `${base}/terrain`;
  if (kind === "journee") return `${base}/releves`;
  return base;
}

/** Enregistre un champ dès qu'il est quitté : rien ne se perd pendant l'audit. */
export async function saveAuditField(input: {
  table: string;
  id: string;
  field: string;
  value: string;
}): Promise<SaveResult> {
  await requireSuperAdmin();
  const table = input.table as EditableTable;
  const fields = EDITABLE[table] as Record<string, z.ZodType> | undefined;
  const schema = fields?.[input.field];
  const id = uuidSchema.safeParse(input.id);
  if (!fields || !schema || !id.success) return { ok: false, message: "Demande invalide." };
  const parsed = schema.safeParse(input.value);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Valeur invalide." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from(table)
    .update({ [input.field]: parsed.data } as never)
    .eq("id", id.data)
    .select(table === "field_audits" ? "id" : "audit_id")
    .maybeSingle();
  if (error || !data) {
    console.error("[audit terrain] enregistrement", error?.message);
    return { ok: false, message: "Pas enregistré. Vérifiez la connexion et réessayez." };
  }
  const row = data as { id?: string; audit_id?: string };
  revalidateAudit(row.audit_id ?? row.id);
  return { ok: true };
}

const createSchema = z.object({
  client_name: EDITABLE.field_audits.client_name,
  flow_studied: optionalText(300),
  audit_date: dateOrNull,
});

/** Crée un audit et ouvre sa fiche. */
export async function createFieldAudit(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireSuperAdmin();
  const parsed = createSchema.safeParse({
    client_name: formData.get("client_name") ?? "",
    flow_studied: formData.get("flow_studied") ?? "",
    audit_date: formData.get("audit_date") ?? "",
  });
  if (!parsed.success) return formError("Vérifiez les champs indiqués.", fieldErrors(parsed.error));

  const supabase = await createClient();
  // Audit ouvert depuis une fiche client : il y reste rattaché.
  const dealId = uuidSchema.safeParse(formData.get("deal_id"));
  const { data, error } = await supabase
    .from("field_audits")
    .insert({
      ...parsed.data,
      created_by: user.id,
      deal_id: dealId.success ? dealId.data : null,
    })
    .select("id")
    .single();
  if (error || !data) {
    console.error("[audit terrain] création", error?.message);
    return formError(UNEXPECTED_ERROR);
  }
  await audit({
    action: "field_audit.created",
    actorUserId: user.id,
    targetType: "field_audit",
    targetId: data.id,
    details: { client: parsed.data.client_name },
  });
  revalidateAudit();
  redirect(`/admin/audits/${data.id}`);
}

/** Passe un audit en cours, terminé ou archivé (un audit ne se supprime pas). */
export async function setFieldAuditStatus(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireSuperAdmin();
  const parsed = z
    .object({ id: uuidSchema, status: z.enum(["en_cours", "termine", "archive"]) })
    .safeParse({ id: formData.get("id"), status: formData.get("status") });
  if (!parsed.success) return formError("Demande invalide.");
  const supabase = await createClient();
  const { error } = await supabase
    .from("field_audits")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.id);
  if (error) return formError(UNEXPECTED_ERROR);
  await audit({
    action: "field_audit.status_changed",
    actorUserId: user.id,
    targetType: "field_audit",
    targetId: parsed.data.id,
    details: { status: parsed.data.status },
  });
  revalidateAudit(parsed.data.id);
  const labels = { en_cours: "Audit rouvert", termine: "Audit terminé", archive: "Audit archivé" };
  return formSuccess(labels[parsed.data.status]);
}

/** Ajoute une étape vide à la fin du flux : on la remplit ensuite champ par champ. */
export async function addAuditStep(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const flow = await getFlow(formData.get("flow_id"));
  if (!flow || flow.kind !== "direct") return formError("Demande invalide.");
  const supabase = await createClient();
  const { data: last } = await supabase
    .from("field_audit_steps")
    .select("position")
    .eq("flow_id", flow.id)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase.from("field_audit_steps").insert({
    audit_id: flow.audit_id,
    flow_id: flow.id,
    stage_id: flow.stage_id,
    position: (last?.position ?? 0) + 1,
  });
  if (error) {
    console.error("[audit terrain] étape", error.message);
    return formError(UNEXPECTED_ERROR);
  }
  revalidateAudit(flow.audit_id);
  return formSuccess("Étape ajoutée");
}

/** Monte ou descend une étape dans le flux. */
export async function moveAuditStep(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const parsed = z
    .object({
      id: uuidSchema,
      direction: z.enum(["up", "down"]),
      table: z.enum(["field_audit_steps", "field_audit_stages"]),
    })
    .safeParse({
      id: formData.get("id"),
      direction: formData.get("direction"),
      table: formData.get("table") ?? "field_audit_steps",
    });
  if (!parsed.success) return formError("Demande invalide.");
  const table = parsed.data.table;
  const supabase = await createClient();
  const { data: step } = await supabase
    .from(table)
    .select("id, audit_id, flow_id, position")
    .eq("id", parsed.data.id)
    .maybeSingle();
  if (!step) return formError("Étape introuvable.");
  const { data: steps } = await supabase
    .from(table)
    .select("id, position")
    .eq("flow_id", step.flow_id)
    .order("position")
    .order("created_at");
  const list = steps ?? [];
  const index = list.findIndex((s) => s.id === step.id);
  const target = parsed.data.direction === "up" ? index - 1 : index + 1;
  if (index < 0 || target < 0 || target >= list.length) return formSuccess("Déjà en place");
  const reordered = [...list];
  const [moved] = reordered.splice(index, 1);
  if (moved) reordered.splice(target, 0, moved);
  for (const [i, s] of reordered.entries()) {
    if (s.position !== i + 1) {
      await supabase
        .from(table)
        .update({ position: i + 1 })
        .eq("id", s.id);
    }
  }
  revalidateAudit(step.audit_id);
  return formSuccess("Ordre mis à jour");
}

const deletableTables = [
  "field_audit_flows",
  "field_audit_steps",
  "field_audit_stages",
  "field_audit_samples",
  "field_audit_tools",
  "field_audit_pain_points",
  "field_audit_ideas",
] as const;

/** Supprime une étape, un outil, un irritant ou une idée (ce sont des notes de travail). */
export async function deleteAuditItem(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const parsed = z
    .object({ id: uuidSchema, table: z.enum(deletableTables) })
    .safeParse({ id: formData.get("id"), table: formData.get("table") });
  if (!parsed.success) return formError("Demande invalide.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from(parsed.data.table)
    .delete()
    .eq("id", parsed.data.id)
    .select("audit_id")
    .maybeSingle();
  if (error || !data) return formError(UNEXPECTED_ERROR);
  revalidateAudit(data.audit_id);
  return formSuccess("Supprimé");
}

const toolSchema = z.object({
  audit_id: uuidSchema,
  name: EDITABLE.field_audit_tools.name,
  used_by: optionalText(200),
});

/** Ajoute un outil à l'inventaire. */
export async function addAuditTool(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const parsed = toolSchema.safeParse({
    audit_id: formData.get("audit_id"),
    name: formData.get("name") ?? "",
    used_by: formData.get("used_by") ?? "",
  });
  if (!parsed.success) return formError("Vérifiez les champs indiqués.", fieldErrors(parsed.error));
  const supabase = await createClient();
  const { error } = await supabase.from("field_audit_tools").insert(parsed.data);
  if (error) return formError(UNEXPECTED_ERROR);
  revalidateAudit(parsed.data.audit_id);
  return formSuccess("Outil ajouté");
}

const painPointSchema = z.object({
  audit_id: uuidSchema,
  description: EDITABLE.field_audit_pain_points.description,
  time_lost: score,
  frequency: score,
  ease: score,
});

/** Ajoute un irritant avec ses trois notes. */
export async function addAuditPainPoint(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const parsed = painPointSchema.safeParse({
    audit_id: formData.get("audit_id"),
    description: formData.get("description") ?? "",
    time_lost: formData.get("time_lost") ?? 3,
    frequency: formData.get("frequency") ?? 3,
    ease: formData.get("ease") ?? 3,
  });
  if (!parsed.success) return formError("Vérifiez les champs indiqués.", fieldErrors(parsed.error));
  const supabase = await createClient();
  const { error } = await supabase.from("field_audit_pain_points").insert(parsed.data);
  if (error) return formError(UNEXPECTED_ERROR);
  revalidateAudit(parsed.data.audit_id);
  return formSuccess("Irritant ajouté");
}

/** Ajoute une idée de solution. */
export async function addAuditIdea(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const parsed = z
    .object({ audit_id: uuidSchema, content: EDITABLE.field_audit_ideas.content })
    .safeParse({ audit_id: formData.get("audit_id"), content: formData.get("content") ?? "" });
  if (!parsed.success) return formError("Vérifiez les champs indiqués.", fieldErrors(parsed.error));
  const supabase = await createClient();
  const { error } = await supabase.from("field_audit_ideas").insert(parsed.data);
  if (error) return formError(UNEXPECTED_ERROR);
  revalidateAudit(parsed.data.audit_id);
  return formSuccess("Idée notée");
}

const uploadSchema = z.object({
  audit_id: uuidSchema,
  step_id: uuidSchema.nullable(),
  file_name: z.string().trim().min(1).max(200),
  mime_type: z
    .string()
    .refine((m) => AUDIT_FILE_TYPES.includes(m), "Ce type de fichier n'est pas accepté"),
  size_bytes: z
    .number()
    .int()
    .min(1, "Fichier vide")
    .max(AUDIT_FILE_MAX_BYTES, "25 Mo maximum par fichier"),
});

export type UploadTicket =
  { ok: true; fileId: string; path: string; token: string } | { ok: false; message: string };

/**
 * Étape 1 de l'envoi d'une photo ou d'un fichier : le serveur vérifie les droits, enregistre
 * la pièce et donne un lien d'envoi signé. Le fichier part ensuite directement vers l'espace privé.
 */
export async function requestAuditUpload(input: {
  audit_id: string;
  step_id: string | null;
  file_name: string;
  mime_type: string;
  size_bytes: number;
}): Promise<UploadTicket> {
  await requireSuperAdmin();
  const parsed = uploadSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Fichier refusé." };
  }
  const extension = (parsed.data.file_name.split(".").pop() ?? "bin")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 8);
  const fileId = crypto.randomUUID();
  const path = `${parsed.data.audit_id}/${fileId}.${extension || "bin"}`;

  const supabase = await createClient();
  const { error } = await supabase.from("field_audit_files").insert({
    id: fileId,
    audit_id: parsed.data.audit_id,
    step_id: parsed.data.step_id,
    storage_path: path,
    file_name: parsed.data.file_name,
    mime_type: parsed.data.mime_type,
    size_bytes: parsed.data.size_bytes,
  });
  if (error) {
    console.error("[audit terrain] pièce jointe", error.message);
    return { ok: false, message: UNEXPECTED_ERROR };
  }

  // Lien d'envoi signé, créé avec la clé serveur une fois les droits vérifiés ci-dessus.
  const db = createServiceClient();
  await ensureAuditsBucket();
  const { data: upload, error: uploadError } = await db.storage
    .from(AUDITS_BUCKET)
    .createSignedUploadUrl(path);
  if (uploadError || !upload) {
    console.error("[audit terrain] lien d'envoi", uploadError?.message);
    await supabase.from("field_audit_files").delete().eq("id", fileId);
    return { ok: false, message: UNEXPECTED_ERROR };
  }
  return { ok: true, fileId, path, token: upload.token };
}

/** Étape 2 : le fichier est arrivé, la pièce apparaît dans l'audit. */
export async function confirmAuditUpload(fileId: string): Promise<SaveResult> {
  await requireSuperAdmin();
  const id = uuidSchema.safeParse(fileId);
  if (!id.success) return { ok: false, message: "Demande invalide." };
  const supabase = await createClient();
  const { data } = await supabase
    .from("field_audit_files")
    .update({ uploaded: true })
    .eq("id", id.data)
    .select("audit_id")
    .maybeSingle();
  if (!data) return { ok: false, message: "Pièce introuvable." };
  revalidateAudit(data.audit_id);
  return { ok: true };
}

/** Supprime une pièce jointe et son fichier. */
export async function deleteAuditFile(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const id = uuidSchema.safeParse(formData.get("id"));
  if (!id.success) return formError("Demande invalide.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("field_audit_files")
    .delete()
    .eq("id", id.data)
    .select("audit_id, storage_path")
    .maybeSingle();
  if (error || !data) return formError(UNEXPECTED_ERROR);
  const { error: removeError } = await createServiceClient()
    .storage.from(AUDITS_BUCKET)
    .remove([data.storage_path]);
  if (removeError) console.error("[audit terrain] suppression fichier", removeError.message);
  revalidateAudit(data.audit_id);
  return formSuccess("Pièce supprimée");
}

/** Résultat de la prise de note sur le terrain. */
export type CaptureResult = { ok: true; id: string } | { ok: false; message: string };

/**
 * Sur le terrain : une nouvelle étape commence maintenant. L'heure est prise par le serveur,
 * la note rapide peut rester vide (photo ou note vocale ensuite).
 */
export async function captureAuditStep(input: {
  flow_id: string;
  quick_note: string;
}): Promise<CaptureResult> {
  await requireSuperAdmin();
  const note = optionalText(1000).safeParse(input.quick_note);
  const flow = await getFlow(input.flow_id);
  if (!note.success || !flow || flow.kind !== "direct") {
    return { ok: false, message: "Demande invalide." };
  }
  const supabase = await createClient();
  const { data: last } = await supabase
    .from("field_audit_steps")
    .select("position")
    .eq("flow_id", flow.id)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data, error } = await supabase
    .from("field_audit_steps")
    .insert({
      audit_id: flow.audit_id,
      flow_id: flow.id,
      stage_id: flow.stage_id,
      position: (last?.position ?? 0) + 1,
      captured_at: new Date().toISOString(),
      quick_note: note.data,
    })
    .select("id")
    .single();
  if (error || !data) {
    console.error("[audit terrain] capture", error?.message);
    return { ok: false, message: "Pas enregistré. Vérifiez la connexion et réessayez." };
  }
  revalidateAudit(flow.audit_id);
  return { ok: true, id: data.id };
}

/** Pose ou retire une étiquette (Attente, Ressaisie, Irritant, Idée) sur une étape. */
export async function toggleAuditStepTag(input: { id: string; tag: string }): Promise<SaveResult> {
  await requireSuperAdmin();
  const id = uuidSchema.safeParse(input.id);
  if (!id.success || !isStepTag(input.tag)) return { ok: false, message: "Demande invalide." };
  const supabase = await createClient();
  const { data: step } = await supabase
    .from("field_audit_steps")
    .select("tags, audit_id")
    .eq("id", id.data)
    .maybeSingle();
  if (!step) return { ok: false, message: "Étape introuvable." };
  const { error } = await supabase
    .from("field_audit_steps")
    .update({ tags: toggleTag(step.tags, input.tag) })
    .eq("id", id.data);
  if (error) return { ok: false, message: "Pas enregistré. Vérifiez la connexion et réessayez." };
  revalidateAudit(step.audit_id);
  return { ok: true };
}

/**
 * Transcrit une note vocale envoyée dans l'espace privé de l'audit et l'ajoute à son étape.
 * L'enregistrement reste disponible même si la transcription échoue.
 */
export async function transcribeAuditVoice(fileId: string): Promise<SaveResult> {
  await requireSuperAdmin();
  const id = uuidSchema.safeParse(fileId);
  if (!id.success) return { ok: false, message: "Demande invalide." };
  const supabase = await createClient();
  const { data: file } = await supabase
    .from("field_audit_files")
    .select("audit_id, step_id, storage_path, mime_type, uploaded")
    .eq("id", id.data)
    .maybeSingle();
  if (!file || !file.uploaded || !file.step_id || !file.mime_type.startsWith("audio/")) {
    return { ok: false, message: "Note vocale introuvable." };
  }
  // Lien de lecture de courte durée, créé avec la clé serveur après le contrôle des droits.
  const { data: signed } = await createServiceClient()
    .storage.from(AUDITS_BUCKET)
    .createSignedUrl(file.storage_path, 600);
  if (!signed?.signedUrl) return { ok: false, message: UNEXPECTED_ERROR };
  const result = await transcribeAudio(signed.signedUrl);
  if (!result.ok) return { ok: false, message: result.error };
  const text = result.transcript.replace(/^Intervenant \d+ : /gm, "").trim();

  const { data: step } = await supabase
    .from("field_audit_steps")
    .select("voice_transcript")
    .eq("id", file.step_id)
    .maybeSingle();
  if (!step) return { ok: false, message: "Étape introuvable." };
  const merged = [step.voice_transcript?.trim(), text].filter(Boolean).join("\n\n").slice(0, 20000);
  const { error } = await supabase
    .from("field_audit_steps")
    .update({ voice_transcript: merged })
    .eq("id", file.step_id);
  if (error) return { ok: false, message: UNEXPECTED_ERROR };
  revalidateAudit(file.audit_id);
  return { ok: true };
}

/**
 * Le soir : propose les 8 points de chaque étape pas encore validée, à partir des notes de
 * terrain. Seuls les points vides sont remplis ; rien de ce qui est écrit n'est remplacé.
 */
export async function prefillFieldAudit(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const flow = await getFlow(formData.get("flow_id"));
  if (!flow || flow.kind !== "direct") return formError("Demande invalide.");
  const auditId = { data: flow.audit_id };
  if (!prefillAvailable()) return formError("Le pré-remplissage n'est pas encore activé.");
  const supabase = await createClient();
  const [{ data: auditRow }, { data: steps }, { data: files }] = await Promise.all([
    supabase
      .from("field_audits")
      .select("client_name, sector, flow_studied, context_notes")
      .eq("id", auditId.data)
      .maybeSingle(),
    supabase
      .from("field_audit_steps")
      .select("*")
      .eq("flow_id", flow.id)
      .order("position")
      .order("created_at"),
    supabase
      .from("field_audit_files")
      .select("step_id, caption")
      .eq("audit_id", auditId.data)
      .eq("uploaded", true),
  ]);
  if (!auditRow || !steps) return formError("Audit introuvable.");

  const durations = stepDurations(steps.map((s) => s.captured_at));
  const pending = steps
    .map((step, index) => ({ step, minutes: durations[index] ?? null }))
    .filter(
      ({ step }) =>
        !step.validated_at &&
        (step.quick_note?.trim() || step.voice_transcript?.trim() || step.tags.length > 0),
    );
  if (pending.length === 0) return formSuccess("Aucune étape à pré-remplir");

  const result = await prefillAuditSteps({
    clientName: auditRow.client_name,
    sector: auditRow.sector,
    flowStudied: flow.name,
    contextNotes: auditRow.context_notes,
    steps: pending.map(({ step, minutes }) => ({
      id: step.id,
      time: step.captured_at
        ? new Date(step.captured_at).toLocaleTimeString("fr-FR", {
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "Europe/Paris",
          })
        : null,
      measuredMinutes: minutes,
      quickNote: step.quick_note,
      tags: step.tags,
      voiceTranscript: step.voice_transcript,
      photoCaptions: (files ?? [])
        .filter((f) => f.step_id === step.id && f.caption)
        .map((f) => f.caption ?? ""),
      filled: Object.fromEntries(STEP_FIELDS.map((f) => [f.key, step[f.key]])),
    })),
  });
  if (!result.ok) return formError(result.error);

  let updated = 0;
  for (const { step, minutes } of pending) {
    const patch = mergeProposal(step, result.proposals.get(step.id) ?? {}, minutes);
    const { error } = await supabase
      .from("field_audit_steps")
      .update({ ...patch, prefilled_at: new Date().toISOString() })
      .eq("id", step.id);
    if (!error) updated += 1;
  }
  revalidateAudit(auditId.data);
  return formSuccess(
    updated > 1 ? `${updated} étapes pré-remplies, à vérifier` : "Étape pré-remplie, à vérifier",
  );
}

/** Valide une étape mise au propre, ou la rouvre. */
export async function setAuditStepValidated(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireSuperAdmin();
  const parsed = z
    .object({ id: uuidSchema, validated: z.enum(["1", "0"]) })
    .safeParse({ id: formData.get("id"), validated: formData.get("validated") });
  if (!parsed.success) return formError("Demande invalide.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("field_audit_steps")
    .update({ validated_at: parsed.data.validated === "1" ? new Date().toISOString() : null })
    .eq("id", parsed.data.id)
    .select("audit_id")
    .maybeSingle();
  if (error || !data) return formError(UNEXPECTED_ERROR);
  revalidateAudit(data.audit_id);
  return formSuccess(parsed.data.validated === "1" ? "Étape validée" : "Étape rouverte");
}

/** Ajoute une étape au parcours (vue sur la durée). */
export async function addAuditStage(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const flow = await getFlow(formData.get("flow_id"));
  if (!flow || flow.kind !== "parcours") return formError("Demande invalide.");
  const name = EDITABLE.field_audit_stages.name.safeParse(formData.get("name") ?? "");
  if (!name.success) {
    return formError("Vérifiez les champs indiqués.", {
      name: name.error.issues[0]?.message ?? "Nommez l'étape",
    });
  }
  const supabase = await createClient();
  const { data: last } = await supabase
    .from("field_audit_stages")
    .select("position")
    .eq("flow_id", flow.id)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase.from("field_audit_stages").insert({
    audit_id: flow.audit_id,
    flow_id: flow.id,
    name: String(name.data),
    position: (last?.position ?? 0) + 1,
  });
  if (error) return formError(UNEXPECTED_ERROR);
  revalidateAudit(flow.audit_id);
  return formSuccess("Étape du parcours ajoutée");
}

/** Désigne l'étape où ça bloque (une seule par parcours), ou retire la désignation. */
export async function setStageBottleneck(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const parsed = z
    .object({ id: uuidSchema, on: z.enum(["1", "0"]) })
    .safeParse({ id: formData.get("id"), on: formData.get("on") });
  if (!parsed.success) return formError("Demande invalide.");
  const supabase = await createClient();
  const { data: stage } = await supabase
    .from("field_audit_stages")
    .select("audit_id, flow_id")
    .eq("id", parsed.data.id)
    .maybeSingle();
  if (!stage) return formError("Étape introuvable.");
  await supabase
    .from("field_audit_stages")
    .update({ is_bottleneck: false })
    .eq("flow_id", stage.flow_id)
    .eq("is_bottleneck", true);
  if (parsed.data.on === "1") {
    const { error } = await supabase
      .from("field_audit_stages")
      .update({ is_bottleneck: true })
      .eq("id", parsed.data.id);
    if (error) return formError(UNEXPECTED_ERROR);
  }
  revalidateAudit(stage.audit_id);
  return formSuccess(parsed.data.on === "1" ? "Blocage indiqué" : "Blocage retiré");
}

/** Relevé de journée : ce que fait la personne observée, maintenant. */
export async function recordAuditSample(input: {
  flow_id: string;
  activity: string;
  note: string;
}): Promise<CaptureResult> {
  await requireSuperAdmin();
  const note = optionalText(300).safeParse(input.note);
  const flow = await getFlow(input.flow_id);
  if (!note.success || !flow || flow.kind !== "journee" || !isSampleActivity(input.activity)) {
    return { ok: false, message: "Demande invalide." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("field_audit_samples")
    .insert({
      audit_id: flow.audit_id,
      flow_id: flow.id,
      activity: input.activity as SampleActivity,
      note: note.data,
    })
    .select("id")
    .single();
  if (error || !data) {
    console.error("[audit terrain] relevé", error?.message);
    return { ok: false, message: "Pas enregistré. Vérifiez la connexion et réessayez." };
  }
  revalidateAudit(flow.audit_id);
  return { ok: true, id: data.id };
}

/** Monter ou descendre une étape (bouton simple dans une page serveur). */
export async function moveAuditOrder(formData: FormData): Promise<void> {
  await moveAuditStep({ status: "idle" }, formData);
}

/** Nouveau flux : on choisit la méthode et un nom, puis on arrive sur le bon écran. */
export async function createAuditFlow(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const parsed = z
    .object({
      audit_id: uuidSchema,
      kind: z.string().refine(isFlowKind, "Choisissez une méthode"),
      name: EDITABLE.field_audit_flows.name,
    })
    .safeParse({
      audit_id: formData.get("audit_id"),
      kind: formData.get("kind") ?? "",
      name: formData.get("name") ?? "",
    });
  if (!parsed.success) return formError("Vérifiez les champs indiqués.", fieldErrors(parsed.error));
  const supabase = await createClient();
  const { data: last } = await supabase
    .from("field_audit_flows")
    .select("position")
    .eq("audit_id", parsed.data.audit_id)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data, error } = await supabase
    .from("field_audit_flows")
    .insert({
      audit_id: parsed.data.audit_id,
      kind: parsed.data.kind as FlowKind,
      name: String(parsed.data.name),
      position: (last?.position ?? 0) + 1,
    })
    .select("id, kind")
    .single();
  if (error || !data) {
    console.error("[audit terrain] flux", error?.message);
    return formError(UNEXPECTED_ERROR);
  }
  revalidateAudit(parsed.data.audit_id);
  redirect(flowHref(parsed.data.audit_id, data.id, data.kind));
}

/** « Zoom terrain » sur une étape de parcours : ouvre (ou crée) l'observation en direct liée. */
export async function openStageZoom(formData: FormData): Promise<void> {
  await requireSuperAdmin();
  const stageId = uuidSchema.safeParse(formData.get("stage_id"));
  if (!stageId.success) return;
  const supabase = await createClient();
  const { data: stage } = await supabase
    .from("field_audit_stages")
    .select("id, audit_id, name")
    .eq("id", stageId.data)
    .maybeSingle();
  if (!stage) return;
  const { data: existing } = await supabase
    .from("field_audit_flows")
    .select("id")
    .eq("stage_id", stage.id)
    .maybeSingle();
  let flowId = existing?.id;
  if (!flowId) {
    const { data: created } = await supabase
      .from("field_audit_flows")
      .insert({
        audit_id: stage.audit_id,
        kind: "direct",
        name: stage.name.slice(0, 120),
        stage_id: stage.id,
        position: 1000,
      })
      .select("id")
      .single();
    flowId = created?.id;
  }
  if (!flowId) return;
  revalidateAudit(stage.audit_id);
  redirect(flowHref(stage.audit_id, flowId, "direct"));
}

/**
 * Synthèse : ajoute aux irritants (ou aux idées) ce qu'un flux a fait remonter, ou l'écarte.
 * La référence d'origine empêche de le reproposer.
 */
export async function handleSuggestion(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const parsed = z
    .object({
      audit_id: uuidSchema,
      ref: z.string().trim().min(1).max(200),
      type: z.enum(["pain", "idea"]),
      text: z.string().trim().min(1).max(1000),
      lever: z.enum(["", "temps", "volume", "transformation"]),
      decision: z.enum(["add", "dismiss"]),
    })
    .safeParse({
      audit_id: formData.get("audit_id"),
      ref: formData.get("ref"),
      type: formData.get("type"),
      text: formData.get("text"),
      lever: formData.get("lever") ?? "",
      decision: formData.get("decision"),
    });
  if (!parsed.success) return formError("Demande invalide.");
  const { audit_id, ref, type, text, lever, decision } = parsed.data;
  const dismissed = decision === "dismiss";
  const supabase = await createClient();
  const { error } =
    type === "pain"
      ? await supabase.from("field_audit_pain_points").insert({
          audit_id,
          description: text,
          lever: lever === "" ? null : lever,
          origin_ref: ref,
          dismissed,
        })
      : await supabase
          .from("field_audit_ideas")
          .insert({ audit_id, content: text, origin_ref: ref, dismissed });
  // Déjà traité (double toucher) : rien à refaire.
  if (error && error.code !== "23505") {
    console.error("[audit terrain] synthèse", error.message);
    return formError(UNEXPECTED_ERROR);
  }
  revalidateAudit(audit_id);
  if (dismissed) return formSuccess("Écarté");
  return formSuccess(type === "pain" ? "Ajouté aux irritants" : "Ajouté aux idées");
}

/**
 * Supprime un audit et tout ce qu'il contient (flux, notes, irritants, fichiers). Il faut
 * retaper le nom du client pour confirmer : c'est définitif.
 */
export async function deleteFieldAudit(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireSuperAdmin();
  const id = uuidSchema.safeParse(formData.get("id"));
  if (!id.success) return formError("Demande invalide.");
  const supabase = await createClient();
  const { data: row } = await supabase
    .from("field_audits")
    .select("id, client_name")
    .eq("id", id.data)
    .maybeSingle();
  if (!row) return formError("Audit introuvable.");
  const typed = String(formData.get("confirmation") ?? "")
    .trim()
    .toLocaleLowerCase("fr");
  if (typed !== row.client_name.trim().toLocaleLowerCase("fr")) {
    return formError("Vérifiez les champs indiqués.", {
      confirmation: "Tapez exactement le nom du client pour confirmer.",
    });
  }

  // Les fichiers de l'audit (photos, notes vocales) : effacés de l'espace privé d'abord.
  const storage = createServiceClient().storage.from(AUDITS_BUCKET);
  const { data: files } = await storage.list(row.id, { limit: 1000 });
  if (files && files.length > 0) {
    const { error: removeError } = await storage.remove(files.map((f) => `${row.id}/${f.name}`));
    if (removeError) {
      console.error("[audit terrain] suppression des fichiers", removeError.message);
      return formError(UNEXPECTED_ERROR);
    }
  }
  const { error } = await supabase.from("field_audits").delete().eq("id", row.id);
  if (error) {
    console.error("[audit terrain] suppression", error.message);
    return formError(UNEXPECTED_ERROR);
  }
  await audit({
    action: "field_audit.deleted",
    actorUserId: user.id,
    targetType: "field_audit",
    targetId: row.id,
    details: { client: row.client_name },
  });
  revalidatePath("/admin/audits");
  redirect("/admin/audits");
}
