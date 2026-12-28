"use client";

import { useActionState } from "react";

import { createFieldAudit } from "@/app/actions/field-audits";
import { Field, FormFeedback, SubmitButton } from "@/components/ui/form-controls";
import { Input } from "@/components/ui/input";
import { initialFormState } from "@/lib/forms";

export function NewAuditForm({
  today,
  deal,
}: {
  today: string;
  deal: { id: string; name: string } | null;
}) {
  const [state, action] = useActionState(createFieldAudit, initialFormState);
  const errors = state.fieldErrors ?? {};
  return (
    <form action={action} className="flex flex-col gap-4">
      {deal ? <input type="hidden" name="deal_id" value={deal.id} /> : null}
      <Field label="Client" htmlFor="audit-client" error={errors.client_name}>
        <Input
          id="audit-client"
          name="client_name"
          required
          defaultValue={deal?.name}
          placeholder="Garage du Chay"
        />
      </Field>
      <Field
        label="Sujet de l'audit"
        htmlFor="audit-flow"
        error={errors.flow_studied}
        hint="Le fil que vous allez suivre, par exemple « du lead à la vente »."
      >
        <Input id="audit-flow" name="flow_studied" placeholder="Du lead à la vente" />
      </Field>
      <Field label="Date de l'audit" htmlFor="audit-date" error={errors.audit_date}>
        <Input id="audit-date" name="audit_date" type="date" defaultValue={today} />
      </Field>
      <FormFeedback state={state} />
      <div>
        <SubmitButton pendingLabel="Création…">Créer l&apos;audit</SubmitButton>
      </div>
    </form>
  );
}
