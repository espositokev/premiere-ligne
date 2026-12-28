"use client";

import { createDeal } from "@/app/actions/crm";
import { ActionForm } from "@/components/crm/action-form";
import { CompanyFields } from "@/components/crm/company-fields";
import { Field, Select } from "@/components/ui/form-controls";
import { PORTFOLIO_KEYS, PORTFOLIOS, type PortfolioKey } from "@/lib/domain/crm";

export function NewDealForm({
  portfolio,
  sectors,
}: {
  portfolio: PortfolioKey;
  sectors: string[];
}) {
  return (
    <ActionForm
      action={createDeal}
      submitLabel="Ajouter"
      pendingLabel="Ajout…"
      submitVariant="primary"
    >
      {(errors) => (
        <>
          <Field label="Portefeuille" htmlFor="new-portfolio">
            <Select id="new-portfolio" name="portfolio" defaultValue={portfolio}>
              {PORTFOLIO_KEYS.map((key) => (
                <option key={key} value={key}>
                  {PORTFOLIOS[key].label}
                </option>
              ))}
            </Select>
          </Field>
          <CompanyFields prefix="new" errors={errors} sectors={sectors} short />
        </>
      )}
    </ActionForm>
  );
}
