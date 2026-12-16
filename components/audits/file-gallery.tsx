import { FileText } from "lucide-react";

import { deleteAuditFile } from "@/app/actions/field-audits";
import { AutosaveField } from "@/components/audits/autosave";
import { ToggleForm } from "@/components/org/toggle-form";
import type { AuditFileView } from "@/lib/data/field-audits";

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} Mo`;
}

/** Photos et fichiers d'un audit ou d'une étape, avec une légende enregistrée automatiquement. */
export function FileGallery({ files }: { files: AuditFileView[] }) {
  if (files.length === 0) return null;
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {files.map((file) => (
        <li
          key={file.id}
          className="flex flex-col gap-2 rounded-(--radius-control) border border-line bg-bone p-2"
        >
          {file.isImage && file.url ? (
            <a href={file.url} target="_blank" rel="noopener noreferrer" className="block">
              {/* Lien signé temporaire vers l'espace privé : pas d'optimisation d'image. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={file.url}
                alt={file.caption ?? file.fileName}
                className="aspect-[4/3] w-full rounded-(--radius-control) bg-surface object-cover"
                loading="lazy"
              />
            </a>
          ) : file.isAudio && file.url ? (
            <audio controls preload="none" src={file.url} className="w-full">
              <a href={file.url}>{file.fileName}</a>
            </audio>
          ) : (
            <a
              href={file.url ?? undefined}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-16 items-center gap-2 rounded-(--radius-control) bg-surface px-3 text-sm font-semibold hover:underline"
            >
              <FileText aria-hidden="true" className="size-5 shrink-0 text-forest" />
              <span className="truncate">{file.fileName}</span>
            </a>
          )}
          <p className="truncate text-xs text-muted">
            {file.fileName} · {formatSize(file.sizeBytes)}
          </p>
          <AutosaveField
            table="field_audit_files"
            id={file.id}
            field="caption"
            label="Légende"
            defaultValue={file.caption}
            placeholder="Ce que montre ce fichier"
          />
          <ToggleForm
            action={deleteAuditFile}
            fields={{ id: file.id }}
            label="Supprimer"
            confirmLabel="Confirmer la suppression"
            variant="ghost"
          />
        </li>
      ))}
    </ul>
  );
}
