"use client";

import { Camera, Paperclip } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { confirmAuditUpload, requestAuditUpload } from "@/app/actions/field-audits";
import { Button } from "@/components/ui/button";
import { AUDIT_FILE_MAX_BYTES, AUDIT_FILE_TYPES } from "@/lib/domain/field-audit";
import { createClient } from "@/lib/supabase/browser";

/** Type d'un fichier : le navigateur ne le donne pas toujours (photos HEIC sur iPhone). */
function mimeOf(file: File): string {
  if (file.type) return file.type;
  const ext = file.name.split(".").pop()?.toLowerCase();
  if (ext === "heic") return "image/heic";
  if (ext === "heif") return "image/heif";
  return "application/octet-stream";
}

/**
 * Prendre une photo ou joindre des fichiers. Chaque fichier part directement dans l'espace privé
 * de l'audit grâce à un lien d'envoi signé par le serveur.
 */
export function FileUploader({
  auditId,
  stepId = null,
}: {
  auditId: string;
  stepId?: string | null;
}) {
  const router = useRouter();
  const camera = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function upload(files: FileList | null) {
    if (!files || files.length === 0) return;
    const list = Array.from(files);
    let sent = 0;
    for (const [index, file] of list.entries()) {
      setBusy(list.length > 1 ? `Envoi ${index + 1}/${list.length}…` : "Envoi…");
      const mime = mimeOf(file);
      if (!AUDIT_FILE_TYPES.includes(mime)) {
        toast.error(`${file.name} : ce type de fichier n'est pas accepté.`);
        continue;
      }
      if (file.size > AUDIT_FILE_MAX_BYTES) {
        toast.error(`${file.name} : 25 Mo maximum par fichier.`);
        continue;
      }
      const ticket = await requestAuditUpload({
        audit_id: auditId,
        step_id: stepId,
        file_name: file.name || "photo.jpg",
        mime_type: mime,
        size_bytes: file.size,
      });
      if (!ticket.ok) {
        toast.error(`${file.name} : ${ticket.message}`);
        continue;
      }
      const { error } = await createClient()
        .storage.from("audits")
        .uploadToSignedUrl(ticket.path, ticket.token, file, { contentType: mime });
      if (error) {
        toast.error(`${file.name} : l'envoi a échoué. Vérifiez la connexion et réessayez.`);
        continue;
      }
      const confirmed = await confirmAuditUpload(ticket.fileId);
      if (confirmed.ok) sent += 1;
    }
    setBusy(null);
    if (camera.current) camera.current.value = "";
    if (picker.current) picker.current.value = "";
    if (sent > 0) {
      toast.success(sent > 1 ? `${sent} fichiers ajoutés` : "Fichier ajouté");
      router.refresh();
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={busy !== null}
          onClick={() => camera.current?.click()}
        >
          <Camera aria-hidden="true" />
          {busy ?? "Prendre une photo"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={busy !== null}
          onClick={() => picker.current?.click()}
        >
          <Paperclip aria-hidden="true" />
          Joindre un fichier
        </Button>
      </div>
      <p className="text-xs text-muted">
        Avant une photo d&apos;écran, cachez les données des clients (noms, téléphones, emails).
      </p>
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => void upload(event.currentTarget.files)}
      />
      <input
        ref={picker}
        type="file"
        multiple
        accept={AUDIT_FILE_TYPES.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => void upload(event.currentTarget.files)}
      />
    </div>
  );
}
