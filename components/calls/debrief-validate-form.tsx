"use client";

import { useActionState } from "react";

import { validateCallAnalysis } from "@/app/actions/call-analyses";
import { ConfirmSubmitButton, Field, FormFeedback } from "@/components/ui/form-controls";
import { Input } from "@/components/ui/input";
import { initialFormState } from "@/lib/forms";

/**
 * Fin du débrief : le manager choisit l'axe prioritaire (il devient une action du plan de progrès)
 * et valide. Les notes retenues entrent dans la matrice.
 */
export function DebriefValidateForm({
  analysisId,
  axes,
  summary,
}: {
  analysisId: string;
  axes: { title: string; skillName: string }[];
  summary: string;
}) {
  const [state, action] = useActionState(validateCallAnalysis, initialFormState);
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="analysis_id" value={analysisId} />
      {axes.length ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-semibold text-forest-deep">
            Axe prioritaire décidé ensemble
          </legend>
          {axes.map((axis, index) => (
            <label
              key={`${axis.title}-${index}`}
              className="flex min-h-11 cursor-pointer items-start gap-3 rounded-(--radius-control) border border-line px-3 py-2.5 has-checked:border-forest has-checked:bg-forest/5"
            >
              <input
                type="radio"
                name="priority"
                value={index}
                defaultChecked={index === 0}
                className="mt-1 accent-forest"
              />
              <span>
                <span className="block text-xs text-muted">{axis.skillName}</span>
                {axis.title}
              </span>
            </label>
          ))}
          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-(--radius-control) border border-line px-3 py-2.5 has-checked:border-forest has-checked:bg-forest/5">
            <input type="radio" name="priority" value="" className="accent-forest" />
            <span className="text-muted">Pas d&apos;action cette fois</span>
          </label>
        </fieldset>
      ) : null}
      {axes.length ? (
        <Field
          label="À travailler d'ici le"
          htmlFor="due-date"
          hint="Facultatif"
          className="max-w-56"
        >
          <Input id="due-date" name="due_date" type="date" />
        </Field>
      ) : null}
      <p className="text-sm text-muted">{summary}</p>
      <FormFeedback state={state} />
      <div>
        <ConfirmSubmitButton label="Valider le débrief" confirmLabel="Oui, valider" />
      </div>
    </form>
  );
}
