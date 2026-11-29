"use client";

import { useActionState } from "react";

import { saveDojoInstructions } from "@/app/actions/ai-instructions";
import { Field, FormFeedback, Select, SubmitButton } from "@/components/ui/form-controls";
import { Input, Textarea } from "@/components/ui/input";
import { initialFormState } from "@/lib/forms";

/** Méthode et Dojo modèle suivis par la génération (super admin). */
export function InstructionsForm({
  method,
  exampleId,
  library,
  defaultExampleTitle,
}: {
  method: string;
  exampleId: string;
  library: { id: string; title: string }[];
  defaultExampleTitle: string;
}) {
  const [state, action] = useActionState(saveDojoInstructions, initialFormState);
  const errors = state.fieldErrors ?? {};
  return (
    <form action={action} className="flex flex-col gap-5">
      <Field
        label="Méthode de création d'un Dojo"
        htmlFor="ai-method"
        hint="Les règles que l'IA suit pour chaque Dojo : structure, nombre de scénarios, ton, durée…"
        error={errors.method}
      >
        <Textarea id="ai-method" name="method" defaultValue={method} rows={22} required />
      </Field>
      <Field
        label="Dojo modèle"
        htmlFor="ai-example"
        hint="L'IA reprend sa structure, son niveau de détail et son style."
        error={errors.example_library_dojo_id}
      >
        <Select id="ai-example" name="example_library_dojo_id" defaultValue={exampleId}>
          <option value="">Modèle d&apos;origine · {defaultExampleTitle}</option>
          {library.map((dojo) => (
            <option key={dojo.id} value={dojo.id}>
              {dojo.title}
            </option>
          ))}
        </Select>
      </Field>
      <Field
        label="Ce qui change (facultatif)"
        htmlFor="ai-note"
        hint="Pour retrouver la version dans l'historique, par exemple « Scénarios plus courts »."
        error={errors.note}
      >
        <Input id="ai-note" name="note" maxLength={200} />
      </Field>
      <SubmitButton className="self-start">Enregistrer une nouvelle version</SubmitButton>
      <FormFeedback state={state} />
    </form>
  );
}
