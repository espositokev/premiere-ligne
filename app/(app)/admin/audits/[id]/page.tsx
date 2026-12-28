import { Download, Lightbulb, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { deleteAuditItem, setFieldAuditStatus } from "@/app/actions/field-audits";
import { AddIdeaForm, AddPainPointForm, AddToolForm } from "@/components/audits/add-forms";
import { AutosaveField, AutosaveSelect, ScorePicker } from "@/components/audits/autosave";
import { CopyButton } from "@/components/audits/copy-button";
import { DeleteAuditForm } from "@/components/audits/delete-audit-form";
import { FlowsOverview } from "@/components/audits/flows-overview";
import { Suggestions } from "@/components/audits/suggestions";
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
  LEVERS,
  rankPainPoints,
  scoreLevel,
} from "@/lib/domain/field-audit";
import { uuidSchema } from "@/lib/validation/schemas";

export const metadata: Metadata = { title: "Audit terrain" };

const TABS = [
  { key: "flux", label: "Flux" },
  { key: "synthese", label: "Synthèse" },
  { key: "contexte", label: "Contexte et outils" },
  { key: "dossier", label: "Dossier" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

/** Anciennes adresses d'onglets (liens enregistrés) vers les nouveaux. */
const LEGACY_TABS: Record<string, TabKey> = {
  irritants: "synthese",
  idees: "synthese",
  outils: "contexte",
  parcours: "flux",
  observations: "flux",
  releves: "flux",
};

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

  const requested = typeof onglet === "string" ? (LEGACY_TABS[onglet] ?? onglet) : "flux";
  const current: TabKey = TABS.some((t) => t.key === requested) ? (requested as TabKey) : "flux";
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
        <Link
          href={detail.deal_id ? `/admin/fiches/${detail.deal_id}` : "/admin/audits"}
          className="font-semibold text-link hover:underline"
        >
          {detail.deal_id ? "← Fiche client" : "← Tous les audits"}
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
        tabs={TABS.map((t) => ({
          ...t,
          label:
            t.key === "flux"
              ? `Flux (${detail.flows.length})`
              : t.key === "synthese"
                ? `Synthèse (${detail.painPoints.length})`
                : t.label,
          href: `/admin/audits/${detail.id}?onglet=${t.key}`,
        }))}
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
                label="Sujet de l'audit"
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
              <div className="border-t border-line pt-3">
                <DeleteAuditForm auditId={detail.id} clientName={detail.client_name} />
              </div>
            </Card>
          </aside>
        </div>
      ) : null}

      {current === "flux" ? <FlowsOverview detail={detail} /> : null}

      {current === "contexte" ? (
        <div className="mt-8 flex flex-col gap-4">
          <h2 className="font-display text-lg font-bold">Outils et données</h2>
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

      {current === "synthese" ? (
        <div className="flex flex-col gap-4">
          <Suggestions detail={detail} />
          <h2 className="font-display text-lg font-bold">Irritants</h2>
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

      {current === "synthese" ? (
        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_22rem]">
          <h2 className="font-display text-lg font-bold lg:col-span-2">Idées</h2>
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
