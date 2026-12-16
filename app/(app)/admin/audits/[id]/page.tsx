import { Check, ClipboardList, Download, Lightbulb, Radio, Sparkles, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  addAuditStep,
  deleteAuditItem,
  prefillFieldAudit,
  setAuditStepValidated,
  setFieldAuditStatus,
} from "@/app/actions/field-audits";
import { AddIdeaForm, AddPainPointForm, AddToolForm } from "@/components/audits/add-forms";
import { AutosaveField, AutosaveSelect, ScorePicker } from "@/components/audits/autosave";
import { CopyButton } from "@/components/audits/copy-button";
import { FunnelTab } from "@/components/audits/funnel-tab";
import { MoveButton } from "@/components/audits/move-button";
import { SamplesTab } from "@/components/audits/samples-tab";
import { FileGallery } from "@/components/audits/file-gallery";
import { FileUploader } from "@/components/audits/file-uploader";
import { ToggleForm } from "@/components/org/toggle-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { TabsNav } from "@/components/ui/tabs-nav";
import { requireSuperAdmin } from "@/lib/auth/current-user";
import { getFieldAudit, toDossierInput } from "@/lib/data/field-audits";
import {
  AUDIT_STATUS_LABELS,
  buildAuditDossier,
  FEASIBILITY_LABELS,
  formatMinutes,
  LEVERS,
  rankPainPoints,
  scoreLevel,
  STEP_FIELDS,
  stepCompleteness,
  stepDurations,
  tagLabel,
  validationProgress,
} from "@/lib/domain/field-audit";
import { uuidSchema } from "@/lib/validation/schemas";

export const metadata: Metadata = { title: "Audit terrain" };

const TABS = [
  { key: "contexte", label: "Contexte" },
  { key: "parcours", label: "Parcours" },
  { key: "observations", label: "Observations" },
  { key: "releves", label: "Relevés" },
  { key: "outils", label: "Outils et données" },
  { key: "irritants", label: "Irritants" },
  { key: "idees", label: "Idées" },
  { key: "dossier", label: "Dossier" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

const LONG_FIELDS = new Set(["gesture", "data_in_out", "pain_points", "workarounds"]);
const FEASIBILITY_OPTIONS = (["oui", "non", "a_verifier"] as const).map((value) => ({
  value,
  label: FEASIBILITY_LABELS[value],
}));
const LEVEL_TONE = { haute: "accent", moyenne: "neutral", basse: "muted" } as const;

export default async function FieldAuditPage({
  params,
  searchParams,
}: PageProps<"/admin/audits/[id]">) {
  await requireSuperAdmin();
  const { id } = await params;
  const { onglet } = await searchParams;
  if (!uuidSchema.safeParse(id).success) notFound();
  const detail = await getFieldAudit(id);
  if (!detail) notFound();

  const current: TabKey = TABS.some((t) => t.key === onglet) ? (onglet as TabKey) : "observations";
  const generalFiles = detail.files.filter((f) => !f.stepId);
  const ranked = rankPainPoints(detail.painPoints);
  const dossier = current === "dossier" ? buildAuditDossier(toDossierInput(detail)) : "";
  const durations = stepDurations(detail.steps.map((s) => s.captured_at));
  const progress = validationProgress(detail.steps);
  const firstOpen = detail.steps.findIndex((s) => !s.validated_at);
  const canPrefill = detail.steps.some(
    (s) =>
      !s.validated_at && (s.quick_note?.trim() || s.voice_transcript?.trim() || s.tags.length > 0),
  );
  const nextStatus =
    detail.status === "en_cours"
      ? { status: "termine", label: "Marquer comme terminé" }
      : { status: "en_cours", label: "Rouvrir l'audit" };

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/admin/audits" className="font-semibold text-forest-light hover:underline">
          ← Tous les audits
        </Link>
      </p>
      <PageHeader
        title={detail.client_name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={detail.status === "en_cours" ? "accent" : "muted"}>
              {AUDIT_STATUS_LABELS[detail.status]}
            </Badge>
            {detail.flow_studied ? <span>{detail.flow_studied}</span> : null}
          </span>
        }
      />
      <TabsNav
        label="Parties de l'audit"
        current={current}
        tabs={TABS.map((t) => ({ ...t, href: `/admin/audits/${detail.id}?onglet=${t.key}` }))}
      />

      {current === "contexte" ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
          <Card className="flex flex-col gap-4">
            <AutosaveField
              table="field_audits"
              id={detail.id}
              field="client_name"
              label="Client"
              defaultValue={detail.client_name}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <AutosaveField
                table="field_audits"
                id={detail.id}
                field="sector"
                label="Secteur"
                defaultValue={detail.sector}
                placeholder="Automobile, immobilier…"
              />
              <AutosaveField
                table="field_audits"
                id={detail.id}
                field="headcount"
                label="Effectif"
                defaultValue={detail.headcount}
                placeholder="25 salariés, 8 vendeurs"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <AutosaveField
                table="field_audits"
                id={detail.id}
                field="audit_date"
                label="Date de l'audit"
                type="date"
                defaultValue={detail.audit_date}
              />
              <AutosaveField
                table="field_audits"
                id={detail.id}
                field="flow_studied"
                label="Flux étudié"
                defaultValue={detail.flow_studied}
                placeholder="Du lead à la vente"
              />
            </div>
            <AutosaveField
              table="field_audits"
              id={detail.id}
              field="contacts"
              label="Interlocuteurs"
              multiline
              defaultValue={detail.contacts}
              placeholder="Rôle et nom de chaque personne rencontrée"
            />
            <AutosaveField
              table="field_audits"
              id={detail.id}
              field="context_notes"
              label="Notes générales"
              multiline
              defaultValue={detail.context_notes}
              placeholder="Ce que le dirigeant attend, ce qui a déjà été essayé…"
            />
          </Card>
          <aside className="flex flex-col gap-4">
            <Card className="flex flex-col gap-3">
              <CardTitle>Photos et fichiers généraux</CardTitle>
              <FileUploader auditId={detail.id} />
              <FileGallery files={generalFiles} />
            </Card>
            <Card className="flex flex-col gap-3">
              <CardTitle>État de l&apos;audit</CardTitle>
              <ToggleForm
                action={setFieldAuditStatus}
                fields={{ id: detail.id, status: nextStatus.status }}
                label={nextStatus.label}
                variant="secondary"
              />
              {detail.status !== "archive" ? (
                <ToggleForm
                  action={setFieldAuditStatus}
                  fields={{ id: detail.id, status: "archive" }}
                  label="Archiver"
                  confirmLabel="Confirmer l'archivage"
                  variant="ghost"
                />
              ) : null}
            </Card>
          </aside>
        </div>
      ) : null}

      {current === "parcours" ? <FunnelTab detail={detail} /> : null}
      {current === "releves" ? <SamplesTab detail={detail} /> : null}

      {current === "observations" ? (
        <div className="flex flex-col gap-4">
          <Card className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col gap-1">
                <CardTitle>Sur le terrain, captez ; le soir, structurez</CardTitle>
                <p className="text-sm text-muted">
                  Le mode terrain note chaque étape en trois mots, avec l&apos;heure, des
                  étiquettes, des photos et des notes vocales. Ensuite, pré-remplissez les 8 points
                  et validez étape par étape.
                </p>
              </div>
              <Button asChild>
                <Link href={`/admin/audits/${detail.id}/terrain`}>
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
                  fields={{ audit_id: detail.id }}
                  label="Pré-remplir les étapes avec l'IA"
                  variant="secondary"
                />
                <p className="text-xs text-muted">
                  Seuls les points vides sont remplis, à partir de vos notes et notes vocales. Rien
                  de ce que vous avez écrit n&apos;est remplacé.
                </p>
              </div>
            ) : null}
          </Card>
          {detail.steps.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="Aucune étape notée"
              text="Ouvrez le mode terrain au début de l'observation, ou ajoutez une étape à la main."
            />
          ) : (
            detail.steps.map((step, index) => {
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
                      {index < detail.steps.length - 1 ? (
                        <MoveButton id={step.id} direction="down" />
                      ) : null}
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
              fields={{ audit_id: detail.id }}
              label="+ Ajouter une étape à la main"
              variant="secondary"
            />
          </div>
        </div>
      ) : null}

      {current === "outils" ? (
        <div className="flex flex-col gap-4">
          {detail.tools.length === 0 ? (
            <EmptyState
              icon={Wrench}
              title="Aucun outil noté"
              text="Notez chaque logiciel ou fichier utilisé, et si on peut en sortir les données."
            />
          ) : (
            detail.tools.map((tool) => (
              <Card key={tool.id} className="flex flex-col gap-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <AutosaveField
                    table="field_audit_tools"
                    id={tool.id}
                    field="name"
                    label="Outil"
                    defaultValue={tool.name}
                  />
                  <AutosaveField
                    table="field_audit_tools"
                    id={tool.id}
                    field="used_by"
                    label="Utilisé par"
                    defaultValue={tool.used_by}
                  />
                </div>
                <AutosaveField
                  table="field_audit_tools"
                  id={tool.id}
                  field="data_held"
                  label="Données qu'il contient"
                  multiline
                  defaultValue={tool.data_held}
                  placeholder="Fiches clients, devis, stock…"
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <AutosaveSelect
                    table="field_audit_tools"
                    id={tool.id}
                    field="export_possible"
                    label="Export des données possible ?"
                    defaultValue={tool.export_possible}
                    options={FEASIBILITY_OPTIONS}
                  />
                  <AutosaveSelect
                    table="field_audit_tools"
                    id={tool.id}
                    field="connection_possible"
                    label="Connexion possible (API) ?"
                    defaultValue={tool.connection_possible}
                    options={FEASIBILITY_OPTIONS}
                  />
                </div>
                <AutosaveField
                  table="field_audit_tools"
                  id={tool.id}
                  field="notes"
                  label="Notes"
                  multiline
                  defaultValue={tool.notes}
                />
                <div className="flex justify-end">
                  <ToggleForm
                    action={deleteAuditItem}
                    fields={{ id: tool.id, table: "field_audit_tools" }}
                    label="Supprimer l'outil"
                    confirmLabel="Confirmer la suppression"
                    variant="ghost"
                  />
                </div>
              </Card>
            ))
          )}
          <Card>
            <CardTitle className="mb-3">Ajouter un outil</CardTitle>
            <AddToolForm auditId={detail.id} />
          </Card>
        </div>
      ) : null}

      {current === "irritants" ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted">
            Classés par priorité : temps perdu × fréquence × facilité à résoudre (de 1 à 125). Les
            premiers deviennent vos pistes chiffrées.
          </p>
          {ranked.map((p, index) => {
            const level = scoreLevel(p.score);
            return (
              <Card key={p.id} className="flex flex-col gap-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-display font-semibold">#{index + 1}</span>
                  <Badge tone={LEVEL_TONE[level]}>
                    Priorité {level} · {p.score}
                  </Badge>
                </div>
                <AutosaveField
                  table="field_audit_pain_points"
                  id={p.id}
                  field="description"
                  label="Irritant"
                  multiline
                  defaultValue={p.description}
                />
                <div className="grid gap-4 sm:grid-cols-3">
                  <ScorePicker
                    table="field_audit_pain_points"
                    id={p.id}
                    field="time_lost"
                    label="Temps perdu"
                    defaultValue={p.time_lost}
                  />
                  <ScorePicker
                    table="field_audit_pain_points"
                    id={p.id}
                    field="frequency"
                    label="Fréquence"
                    defaultValue={p.frequency}
                  />
                  <ScorePicker
                    table="field_audit_pain_points"
                    id={p.id}
                    field="ease"
                    label="Facilité à résoudre"
                    defaultValue={p.ease}
                  />
                </div>
                <div className="flex items-end justify-between gap-3">
                  <div className="w-full max-w-64">
                    <AutosaveSelect
                      table="field_audit_pain_points"
                      id={p.id}
                      field="lever"
                      label="Levier"
                      defaultValue={p.lever ?? ""}
                      options={[
                        { value: "", label: "Non rangé" },
                        ...LEVERS.map((l) => ({ value: l.key, label: `${l.label} · ${l.hint}` })),
                      ]}
                    />
                  </div>
                  <ToggleForm
                    action={deleteAuditItem}
                    fields={{ id: p.id, table: "field_audit_pain_points" }}
                    label="Supprimer"
                    confirmLabel="Confirmer la suppression"
                    variant="ghost"
                  />
                </div>
              </Card>
            );
          })}
          <Card>
            <CardTitle className="mb-3">Ajouter un irritant</CardTitle>
            <AddPainPointForm auditId={detail.id} />
          </Card>
        </div>
      ) : null}

      {current === "idees" ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
          <div className="flex flex-col gap-4">
            {detail.ideas.length === 0 ? (
              <EmptyState
                icon={Lightbulb}
                title="Aucune idée notée"
                text="Notez les idées au fil de l'eau, à part des observations."
              />
            ) : (
              detail.ideas.map((idea, index) => (
                <Card key={idea.id} className="flex flex-col gap-3">
                  <AutosaveField
                    table="field_audit_ideas"
                    id={idea.id}
                    field="content"
                    label={`Idée ${index + 1}`}
                    multiline
                    defaultValue={idea.content}
                  />
                  <div className="flex justify-end">
                    <ToggleForm
                      action={deleteAuditItem}
                      fields={{ id: idea.id, table: "field_audit_ideas" }}
                      label="Supprimer"
                      confirmLabel="Confirmer la suppression"
                      variant="ghost"
                    />
                  </div>
                </Card>
              ))
            )}
            <Card>
              <AddIdeaForm auditId={detail.id} />
            </Card>
          </div>
          <Card className="h-fit bg-bone">
            <CardTitle className="mb-2">Les signaux d&apos;une piste IA</CardTitle>
            <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm">
              <li>Copier-coller ou ressaisie entre deux outils</li>
              <li>Rédaction répétitive : mails, comptes rendus, devis, annonces</li>
              <li>Recherche d&apos;une information dans des documents</li>
              <li>Relances oubliées, leads qui attendent</li>
              <li>Tri ou qualification à la main</li>
              <li>Tâches repoussées au soir ou au vendredi</li>
            </ul>
          </Card>
        </div>
      ) : null}

      {current === "dossier" ? (
        <div className="flex flex-col gap-4">
          <Card className="flex flex-col gap-3 bg-bone">
            <p className="text-sm">
              <strong>Pour concevoir la solution :</strong> ouvrez une conversation avec Claude,
              écrivez <code className="rounded bg-surface px-1">/conception-solution-ia</code>, puis
              collez ce dossier. Joignez aussi les photos utiles : elles ne sont pas incluses dans
              le texte.
            </p>
            <div className="flex flex-wrap gap-2">
              <CopyButton text={dossier} />
              <Button asChild variant="outline">
                <a href={`/admin/audits/${detail.id}/dossier`} download>
                  <Download aria-hidden="true" />
                  Télécharger (.md)
                </a>
              </Button>
            </div>
          </Card>
          <pre className="overflow-x-auto rounded-(--radius-card) border border-line bg-surface p-4 font-mono text-sm leading-relaxed whitespace-pre-wrap">
            {dossier}
          </pre>
        </div>
      ) : null}
    </>
  );
}
