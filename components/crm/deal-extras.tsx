"use client";

import { addToPortfolio, deleteDeal, linkAudit } from "@/app/actions/crm";
import { Select } from "@/components/ui/form-controls";
import { PORTFOLIOS, type PortfolioKey } from "@/lib/domain/crm";

import { ActionForm, DeleteButton } from "./action-form";

export function LinkAuditForm({
  dealId,
  audits,
}: {
  dealId: string;
  audits: { id: string; name: string; date: string | null }[];
}) {
  return (
    <ActionForm
      action={linkAudit}
      hidden={{ deal_id: dealId }}
      submitLabel="Rattacher"
      submitVariant="outline"
      className="gap-3"
    >
      <Select name="audit_id" aria-label="Audit déjà fait" defaultValue="">
        <option value="">Rattacher un audit déjà fait…</option>
        {audits.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </Select>
    </ActionForm>
  );
}

export function OtherPortfolioForm({
  dealId,
  portfolios,
}: {
  dealId: string;
  portfolios: PortfolioKey[];
}) {
  return (
    <ActionForm
      action={addToPortfolio}
      hidden={{ deal_id: dealId }}
      submitLabel="Suivre aussi ici"
      submitVariant="outline"
      className="gap-3"
    >
      <Select name="portfolio" aria-label="Autre activité">
        {portfolios.map((key) => (
          <option key={key} value={key}>
            {PORTFOLIOS[key].label}
          </option>
        ))}
      </Select>
    </ActionForm>
  );
}

export function DeleteDealButton({ dealId }: { dealId: string }) {
  return (
    <DeleteButton action={deleteDeal} values={{ deal_id: dealId }} label="Supprimer la fiche" />
  );
}
