import { confirmAuditUpload, requestAuditUpload } from "@/app/actions/field-audits";
import { AUDIT_FILE_MAX_BYTES, AUDIT_FILE_TYPES } from "@/lib/domain/field-audit";
import { createClient } from "@/lib/supabase/browser";

/** Type d'un fichier : le navigateur ne le donne pas toujours (photos HEIC sur iPhone). */
export function mimeOf(blobType: string, fileName: string): string {
  const type = blobType.split(";")[0]?.trim() ?? "";
  if (type) return type;
  const ext = fileName.split(".").pop()?.toLowerCase();
  if (ext === "heic") return "image/heic";
  if (ext === "heif") return "image/heif";
  return "application/octet-stream";
}

export type UploadOutcome = { ok: true; fileId: string } | { ok: false; message: string };

/**
 * Envoie une photo, un fichier ou une note vocale dans l'espace privé de l'audit :
 * le serveur vérifie les droits et donne un lien d'envoi signé, puis confirme l'arrivée.
 */
export async function uploadAuditFile(
  file: Blob,
  fileName: string,
  auditId: string,
  stepId: string | null,
): Promise<UploadOutcome> {
  const mime = mimeOf(file.type, fileName);
  if (!AUDIT_FILE_TYPES.includes(mime)) {
    return { ok: false, message: "ce type de fichier n'est pas accepté." };
  }
  if (file.size > AUDIT_FILE_MAX_BYTES) return { ok: false, message: "25 Mo maximum par fichier." };
  const ticket = await requestAuditUpload({
    audit_id: auditId,
    step_id: stepId,
    file_name: fileName,
    mime_type: mime,
    size_bytes: file.size,
  });
  if (!ticket.ok) return { ok: false, message: ticket.message };
  const { error } = await createClient()
    .storage.from("audits")
    .uploadToSignedUrl(ticket.path, ticket.token, file, { contentType: mime });
  if (error) return { ok: false, message: "l'envoi a échoué. Vérifiez la connexion et réessayez." };
  const confirmed = await confirmAuditUpload(ticket.fileId);
  if (!confirmed.ok) return { ok: false, message: confirmed.message };
  return { ok: true, fileId: ticket.fileId };
}
