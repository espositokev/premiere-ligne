"use client";

import { Camera, Paperclip } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { uploadAuditFile } from "@/components/audits/upload-file";
import { Button } from "@/components/ui/button";
import { AUDIT_FILE_TYPES } from "@/lib/domain/field-audit";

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
      const outcome = await uploadAuditFile(file, file.name || "photo.jpg", auditId, stepId);
      if (!outcome.ok) {
        toast.error(`${file.name} : ${outcome.message}`);
        continue;
      }
      sent += 1;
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
