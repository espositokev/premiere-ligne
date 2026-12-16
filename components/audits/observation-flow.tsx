import { Check, ClipboardList, Radio, Sparkles } from "lucide-react";
import Link from "next/link";

import {
  addAuditStep,
  deleteAuditItem,
  prefillFieldAudit,
  setAuditStepValidated,
} from "@/app/actions/field-audits";
import { AutosaveField } from "@/components/audits/autosave";
import { FileGallery } from "@/components/audits/file-gallery";
import { FileUploader } from "@/components/audits/file-uploader";
import { MoveButton } from "@/components/audits/move-button";
import { ToggleForm } from "@/components/org/toggle-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/page";
import type { FieldAuditDetail } from "@/lib/data/field-audits";
import {
  formatMinutes,
  STEP_FIELDS,
  stepCompleteness,
  stepDurations,
  tagLabel,
  validationProgress,
} from "@/lib/domain/field-audit";

const LONG_FIELDS = new Set(["gesture", "data_in_out", "pain_points", "workarounds"]);

/**
 * Observation en direct, mise au propre : les étapes notées sur le terrain, pré-remplies puis
 * validées une à une.
 */
export function ObservationFlow({
  detail,
  flow,
}: {
  detail: FieldAuditDetail;
  flow: FieldAuditDetail["flows"][number];
}) {
  const steps = detail.steps.filter((s) => s.flow_id === flow.id);
  const durations = stepDurations(steps.map((s) => s.captured_at));
  const progress = validationProgress(steps);
  const firstOpen = steps.findIndex((s) => !s.validated_at);
  const canPrefill = steps.some(
    (s) =>
      !s.validated_at && (s.quick_note?.trim() || s.voice_transcript?.trim() || s.tags.length > 0),
  );

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <CardTitle>Sur le terrain, captez ; le soir, structurez</CardTitle>
            <p className="text-sm text-muted">
              Le mode terrain note chaque étape en trois mots, avec l&apos;heure, des étiquettes,
              des photos et des notes vocales. Ensuite, pré-remplissez les 8 points et validez étape
              par étape.
            </p>
          </div>
          <Button asChild>
            <Link href={`/admin/audits/${detail.id}/flux/${flow.id}/terrain`}>
              <Radio aria-hidden="true" />
              Mode terrain
            </Link>
          </Button>
        </div>
        {progress.total > 0 ? (
          <div className="flex items-center gap-3">
            <div
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-line"
              role="progressbar"
              aria-label="Étapes validées"
              aria-valuemin={0}
              aria-valuemax={progress.total}
              aria-valuenow={progress.validated}
            >
              <div
                className="h-full rounded-full bg-forest transition-[width] duration-300"
                style={{ width: `${(progress.validated / progress.total) * 100}%` }}
              />
            </div>
            <span className="text-sm font-semibold tabular-nums">
              {progress.validated} / {progress.total} validées
            </span>
          </div>
        ) : null}
        {canPrefill ? (
          <div className="flex flex-col gap-2 border-t border-line pt-3">
            <ToggleForm
              action={prefillFieldAudit}
              fields={{ flow_id: flow.id }}
              label="Pré-remplir les étapes avec l'IA"
              variant="secondary"
            />
            <p className="text-xs text-muted">
              Seuls les points vides sont remplis, à partir de vos notes et notes vocales. Rien de
              ce que vous avez écrit n&apos;est remplacé.
            </p>
          </div>
        ) : null}
      </Card>
      {steps.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="Aucune étape notée"
          text="Ouvrez le mode terrain au début de l'observation, ou ajoutez une étape à la main."
        />
      ) : (
        steps.map((step, index) => {
          const filled = stepCompleteness(step);
          const files = detail.files.filter((f) => f.stepId === step.id);
          const minutes = durations[index];
          const title =
            step.gesture?.split("\n")[0] || step.quick_note?.trim() || "Geste à décrire";
          const meta = [
            step.captured_at
              ? new Date(step.captured_at).toLocaleTimeString("fr-FR", {
                  hour: "2-digit",
                  minute: "2-digit",
                  timeZone: "Europe/Paris",
                })
              : null,
            minutes !== null && minutes !== undefined ? formatMinutes(minutes) : null,
            `${filled}/8 points`,
            files.length > 0 ? `${files.length} pièce${files.length > 1 ? "s" : ""}` : null,
          ].filter(Boolean);
          const hasFieldNotes =
            Boolean(step.quick_note?.trim()) ||
            step.tags.length > 0 ||
            Boolean(step.voice_transcript?.trim());
          return (
            <details
              key={step.id}
              open={index === firstOpen}
              className={`group rounded-(--radius-card) bg-surface ${index === firstOpen ? "border-2 border-forest" : "border border-line"}`}
            >
              <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                {step.validated_at ? (
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-success text-white">
                    <Check aria-hidden="true" className="size-4" strokeWidth={3} />
                    <span className="sr-only">Validée</span>
                  </span>
                ) : (
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-forest text-xs font-bold">
                    {index + 1}
                  </span>
                )}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-semibold">{title}</span>
                  <span className="truncate text-xs text-muted tabular-nums">
                    Étape {index + 1} · {meta.join(" · ")}
                  </span>
                </span>
              </summary>
              <div className="flex flex-col gap-4 border-t border-line px-4 py-4">
                {hasFieldNotes ? (
                  <div className="flex flex-col gap-3 rounded-(--radius-control) bg-bone p-3">
                    <AutosaveField
                      table="field_audit_steps"
                      id={step.id}
                      field="quick_note"
                      label="Note prise sur le terrain"
                      defaultValue={step.quick_note}
                    />
                    {step.tags.length > 0 ? (
                      <p className="flex flex-wrap gap-1.5">
                        {step.tags.map((tag) => (
                          <Badge key={tag} tone="neutral">
                            {tagLabel(tag)}
                          </Badge>
                        ))}
                      </p>
                    ) : null}
                    {step.voice_transcript ? (
                      <div className="flex flex-col gap-1">
                        <p className="text-sm font-semibold">Note vocale (transcription)</p>
                        <p className="text-sm whitespace-pre-line text-muted">
                          {step.voice_transcript}
                        </p>
                      </div>
                    ) : null}
                  </div>
                ) : null}
                {step.prefilled_at && !step.validated_at ? (
                  <p className="flex items-start gap-2 rounded-(--radius-control) bg-fluo/30 px-3 py-2 text-sm font-medium text-forest-deep">
                    <Sparkles aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                    Pré-rempli d&apos;après vos notes. Vérifiez et corrigez avant de valider.
                  </p>
                ) : null}
                <div className="grid gap-4 sm:grid-cols-2">
                  {STEP_FIELDS.map((f) => (
                    <AutosaveField
                      key={f.key}
                      table="field_audit_steps"
                      id={step.id}
                      field={f.key}
                      label={f.label}
                      defaultValue={step[f.key]}
                      placeholder={f.hint}
                      multiline={LONG_FIELDS.has(f.key)}
                    />
                  ))}
                </div>
                <div className="flex flex-col gap-3">
                  <p className="text-sm font-semibold">Photos, notes vocales et fichiers</p>
                  <FileUploader auditId={detail.id} stepId={step.id} />
                  <FileGallery files={files} />
                </div>
                <div className="flex flex-wrap items-start gap-2 border-t border-line pt-3">
                  <ToggleForm
                    action={setAuditStepValidated}
                    fields={{ id: step.id, validated: step.validated_at ? "0" : "1" }}
                    label={step.validated_at ? "Rouvrir l'étape" : "Valider l'étape"}
                    variant={step.validated_at ? "ghost" : "primary"}
                  />
                  {index > 0 ? <MoveButton id={step.id} direction="up" /> : null}
                  {index < steps.length - 1 ? <MoveButton id={step.id} direction="down" /> : null}
                  <div className="ml-auto">
                    <ToggleForm
                      action={deleteAuditItem}
                      fields={{ id: step.id, table: "field_audit_steps" }}
                      label="Supprimer l'étape"
                      confirmLabel="Confirmer la suppression"
                      variant="ghost"
                    />
                  </div>
                </div>
              </div>
            </details>
          );
        })
      )}
      <div>
        <ToggleForm
          action={addAuditStep}
          fields={{ flow_id: flow.id }}
          label="+ Ajouter une étape à la main"
          variant="secondary"
        />
      </div>
    </div>
  );
}
