import { ArrowDown, ArrowUp, ClipboardList, Download, Lightbulb, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  addAuditStep,
  deleteAuditItem,
  moveAuditStep,
  setFieldAuditStatus,
} from "@/app/actions/field-audits";
import { AddIdeaForm, AddPainPointForm, AddToolForm } from "@/components/audits/add-forms";
import { AutosaveField, AutosaveSelect, ScorePicker } from "@/components/audits/autosave";
import { CopyButton } from "@/components/audits/copy-button";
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
  rankPainPoints,
  scoreLevel,
  STEP_FIELDS,
  stepCompleteness,
} from "@/lib/domain/field-audit";
import { uuidSchema } from "@/lib/validation/schemas";

export const metadata: Metadata = { title: "Audit terrain" };

const TABS = [
  { key: "contexte", label: "Contexte" },
  { key: "observations", label: "Observations" },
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

      {current === "observations" ? (
        <div className="flex flex-col gap-4">
          <Card className="bg-bone">
            <p className="text-sm">
              <strong>Suivez une vraie affaire de bout en bout.</strong> Une étape = un geste. Le
              matin, observez sans interrompre ; l&apos;après-midi, demandez « montre-moi comment tu
              fais ». Pour dicter au lieu de taper, utilisez le micro du clavier de votre téléphone.
            </p>
          </Card>
          {detail.steps.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="Aucune étape notée"
              text="Ajoutez la première étape du flux que vous suivez."
            />
          ) : (
            detail.steps.map((step, index) => {
              const filled = stepCompleteness(step);
              const files = detail.files.filter((f) => f.stepId === step.id);
              const isLast = index === detail.steps.length - 1;
              return (
                <details
                  key={step.id}
                  open={isLast}
                  className="group rounded-(--radius-card) border border-line bg-surface"
                >
                  <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                    <span className="flex min-w-0 flex-col">
                      <span className="font-display font-semibold">Étape {index + 1}</span>
                      <span className="truncate text-sm text-muted">
                        {step.gesture?.split("\n")[0] || "Geste à décrire"}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs text-muted tabular-nums">
                      {filled}/8 points
                      {files.length > 0
                        ? ` · ${files.length} pièce${files.length > 1 ? "s" : ""}`
                        : ""}
                    </span>
                  </summary>
                  <div className="flex flex-col gap-4 border-t border-line px-4 py-4">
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
                      <p className="text-sm font-semibold">Photos et fichiers de l&apos;étape</p>
                      <FileUploader auditId={detail.id} stepId={step.id} />
                      <FileGallery files={files} />
                    </div>
                    <div className="flex flex-wrap items-start gap-2 border-t border-line pt-3">
                      {index > 0 ? <MoveButton id={step.id} direction="up" /> : null}
                      {!isLast ? <MoveButton id={step.id} direction="down" /> : null}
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
              label="+ Ajouter une étape"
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
                <div className="flex justify-end">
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

function MoveButton({ id, direction }: { id: string; direction: "up" | "down" }) {
  return (
    <form action={moveAuditStepAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="direction" value={direction} />
      <Button type="submit" variant="ghost" size="sm">
        {direction === "up" ? <ArrowUp aria-hidden="true" /> : <ArrowDown aria-hidden="true" />}
        {direction === "up" ? "Monter" : "Descendre"}
      </Button>
    </form>
  );
}

/** Variante sans état de formulaire, pour un simple bouton dans une page serveur. */
async function moveAuditStepAction(formData: FormData) {
  "use server";
  await moveAuditStep({ status: "idle" }, formData);
}
