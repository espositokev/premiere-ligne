"use client";

import { ChevronRight } from "lucide-react";
import { useState } from "react";

import { createDeal } from "@/app/actions/crm";
import { ActionForm } from "@/components/crm/action-form";
import { CompanyFields } from "@/components/crm/company-fields";
import { DetailFields } from "@/components/crm/detail-fields";
import { Field, Select } from "@/components/ui/form-controls";
import { PORTFOLIO_KEYS, PORTFOLIOS, type FieldChoices, type PortfolioKey } from "@/lib/domain/crm";

export function NewDealForm({
  portfolio,
  sectors,
  choices,
}: {
  portfolio: PortfolioKey;
  sectors: string[];
  choices: FieldChoices;
}) {
  const [current, setCurrent] = useState(portfolio);
  const [open, setOpen] = useState(false);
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
            <Select
              id="new-portfolio"
              name="portfolio"
              value={current}
              onChange={(event) => setCurrent(event.target.value as PortfolioKey)}
            >
              {PORTFOLIO_KEYS.map((key) => (
                <option key={key} value={key}>
                  {PORTFOLIOS[key].label}
                </option>
              ))}
            </Select>
          </Field>
          <CompanyFields prefix="new" errors={errors} sectors={sectors} short />
          {/* Replié, mais toujours envoyé. Une erreur à l'intérieur le rouvre. */}
          <details
            open={open || PORTFOLIOS[current].fields.some((f) => errors[f.key])}
            onToggle={(event) => setOpen(event.currentTarget.open)}
            className="group rounded-(--radius-card) border border-line"
          >
            <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 px-4 font-semibold [&::-webkit-details-marker]:hidden">
              <ChevronRight
                aria-hidden="true"
                className="size-4 shrink-0 transition-transform duration-150 group-open:rotate-90 motion-reduce:transition-none"
              />
              <span>
                {PORTFOLIOS[current].detailsTitle}{" "}
                <span className="font-medium text-muted">(facultatif)</span>
              </span>
            </summary>
            <div className="border-t border-line p-4">
              <DetailFields
                key={current}
                portfolio={current}
                choices={choices[current]}
                errors={errors}
                atCreation
              />
            </div>
          </details>
        </>
      )}
    </ActionForm>
  );
}
