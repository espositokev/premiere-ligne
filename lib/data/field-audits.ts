import "server-only";

import { requireSuperAdmin } from "@/lib/auth/current-user";
import type { AuditDossierInput, AuditStatus, Feasibility } from "@/lib/domain/field-audit";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

export const AUDITS_BUCKET = "audits";

/** Crée l'espace de stockage privé s'il manque (premier envoi sur un projet neuf). */
export async function ensureAuditsBucket(): Promise<void> {
  const db = createServiceClient();
  const { data } = await db.storage.getBucket(AUDITS_BUCKET);
  if (data) return;
  const { error } = await db.storage.createBucket(AUDITS_BUCKET, {
    public: false,
    fileSizeLimit: 26214400,
  });
  if (error && !/already exists/i.test(error.message)) {
    console.error("[audit terrain] espace de stockage", error.message);
  }
}

export type AuditListItem = {
  id: string;
  clientName: string;
  flowStudied: string | null;
  auditDate: string | null;
  status: AuditStatus;
  updatedAt: string;
  stepCount: number;
  painPointCount: number;
};

/** Tous les audits, les plus récents d'abord. */
export async function listFieldAudits(): Promise<AuditListItem[]> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("field_audits")
    .select(
      "id, client_name, flow_studied, audit_date, status, updated_at, field_audit_steps(count), field_audit_pain_points(count)",
    )
    .order("updated_at", { ascending: false });
  if (error) console.error("[audits terrain] liste", error.message);
  return (data ?? []).map((row) => {
    const r = row as typeof row & {
      field_audit_steps?: { count: number }[];
      field_audit_pain_points?: { count: number }[];
    };
    return {
      id: r.id,
      clientName: r.client_name,
      flowStudied: r.flow_studied,
      auditDate: r.audit_date,
      status: r.status,
      updatedAt: r.updated_at,
      stepCount: r.field_audit_steps?.[0]?.count ?? 0,
      painPointCount: r.field_audit_pain_points?.[0]?.count ?? 0,
    };
  });
}

export type AuditFileView = {
  id: string;
  stepId: string | null;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  caption: string | null;
  url: string | null;
  isImage: boolean;
  isAudio: boolean;
};

export type FieldAuditDetail = {
  id: string;
  client_name: string;
  sector: string | null;
  headcount: string | null;
  flow_studied: string | null;
  contacts: string | null;
  context_notes: string | null;
  audit_date: string | null;
  status: AuditStatus;
  updated_at: string;
  steps: {
    id: string;
    position: number;
    actor: string | null;
    gesture: string | null;
    tool: string | null;
    data_in_out: string | null;
    duration: string | null;
    frequency: string | null;
    pain_points: string | null;
    workarounds: string | null;
    captured_at: string | null;
    quick_note: string | null;
    tags: string[];
    voice_transcript: string | null;
    prefilled_at: string | null;
    validated_at: string | null;
  }[];
  tools: {
    id: string;
    name: string;
    used_by: string | null;
    data_held: string | null;
    export_possible: Feasibility;
    connection_possible: Feasibility;
    notes: string | null;
  }[];
  painPoints: {
    id: string;
    description: string;
    time_lost: number;
    frequency: number;
    ease: number;
  }[];
  ideas: { id: string; content: string }[];
  files: AuditFileView[];
};

/** Un audit et tout son contenu. Les photos ont un lien signé valable une heure. */
export async function getFieldAudit(id: string): Promise<FieldAuditDetail | null> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data: auditRow } = await supabase
    .from("field_audits")
    .select(
      "id, client_name, sector, headcount, flow_studied, contacts, context_notes, audit_date, status, updated_at",
    )
    .eq("id", id)
    .maybeSingle();
  if (!auditRow) return null;

  const [steps, tools, painPoints, ideas, files] = await Promise.all([
    supabase
      .from("field_audit_steps")
      .select(
        "id, position, actor, gesture, tool, data_in_out, duration, frequency, pain_points, workarounds, captured_at, quick_note, tags, voice_transcript, prefilled_at, validated_at",
      )
      .eq("audit_id", id)
      .order("position")
      .order("created_at"),
    supabase
      .from("field_audit_tools")
      .select("id, name, used_by, data_held, export_possible, connection_possible, notes")
      .eq("audit_id", id)
      .order("created_at"),
    supabase
      .from("field_audit_pain_points")
      .select("id, description, time_lost, frequency, ease")
      .eq("audit_id", id)
      .order("created_at"),
    supabase.from("field_audit_ideas").select("id, content").eq("audit_id", id).order("created_at"),
    supabase
      .from("field_audit_files")
      .select("id, step_id, storage_path, file_name, mime_type, size_bytes, caption")
      .eq("audit_id", id)
      .eq("uploaded", true)
      .order("created_at"),
  ]);

  const fileRows = files.data ?? [];
  const urls = new Map<string, string>();
  if (fileRows.length > 0) {
    // Lecture avec la clé serveur, une fois les droits du super admin vérifiés ci-dessus.
    const { data: signed } = await createServiceClient()
      .storage.from(AUDITS_BUCKET)
      .createSignedUrls(
        fileRows.map((f) => f.storage_path),
        3600,
      );
    for (const s of signed ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
  }

  return {
    ...auditRow,
    steps: steps.data ?? [],
    tools: tools.data ?? [],
    painPoints: painPoints.data ?? [],
    ideas: ideas.data ?? [],
    files: fileRows.map((f) => ({
      id: f.id,
      stepId: f.step_id,
      fileName: f.file_name,
      mimeType: f.mime_type,
      sizeBytes: f.size_bytes,
      caption: f.caption,
      url: urls.get(f.storage_path) ?? null,
      isImage: f.mime_type.startsWith("image/"),
      isAudio: f.mime_type.startsWith("audio/"),
    })),
  };
}

/** Données du dossier d'audit à donner à Claude. */
export function toDossierInput(detail: FieldAuditDetail): AuditDossierInput {
  const stepNumber = new Map(detail.steps.map((s, i) => [s.id, i + 1]));
  return {
    client_name: detail.client_name,
    sector: detail.sector,
    headcount: detail.headcount,
    flow_studied: detail.flow_studied,
    contacts: detail.contacts,
    context_notes: detail.context_notes,
    audit_date: detail.audit_date,
    steps: detail.steps.map((s, i) => ({ ...s, position: i + 1 })),
    tools: detail.tools,
    painPoints: detail.painPoints,
    ideas: detail.ideas.map((i) => i.content),
    files: detail.files.map((f) => ({
      file_name: f.fileName,
      caption: f.caption,
      step_position: f.stepId ? (stepNumber.get(f.stepId) ?? null) : null,
    })),
  };
}
