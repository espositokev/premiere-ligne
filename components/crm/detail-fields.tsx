import { Field } from "@/components/ui/form-controls";
import { Input } from "@/components/ui/input";
import { PORTFOLIOS, type PortfolioKey } from "@/lib/domain/crm";

import { ChoiceInput } from "./choice-input";

/** Informations propres à une activité ; `atCreation` laisse de côté ce qu'on ne sait pas encore. */
export function DetailFields({
  portfolio,
  values = {},
  choices = {},
  errors,
  atCreation = false,
}: {
  portfolio: PortfolioKey;
  values?: Record<string, string>;
  choices?: Record<string, string[]>;
  errors: Record<string, string>;
  atCreation?: boolean;
}) {
  return (
    <div className="flex flex-col gap-4">
      {PORTFOLIOS[portfolio].fields
        .filter((f) => !(atCreation && f.later))
        .map((f) => (
          <Field
            key={f.key}
            label={f.label}
            htmlFor={`detail-${f.key}`}
            hint={f.hint}
            error={errors[f.key]}
          >
            {f.choice ? (
              <ChoiceInput
                id={`detail-${f.key}`}
                name={f.key}
                maxLength={300}
                choices={choices[f.key] ?? []}
                defaultValue={values[f.key]}
              />
            ) : (
              <Input
                id={`detail-${f.key}`}
                name={f.key}
                type={f.kind === "time" ? "time" : "text"}
                maxLength={300}
                inputMode={f.kind === "number" ? "decimal" : f.kind === "url" ? "url" : undefined}
                defaultValue={values[f.key] ?? ""}
                autoComplete="off"
              />
            )}
          </Field>
        ))}
    </div>
  );
}
