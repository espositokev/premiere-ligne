"use client";

import { useActionState, useState } from "react";

import { deleteFieldAudit } from "@/app/actions/field-audits";
import { Button } from "@/components/ui/button";
import { Field, FormFeedback, SubmitButton } from "@/components/ui/form-controls";
import { Input } from "@/components/ui/input";
import { initialFormState } from "@/lib/forms";

/** Suppression définitive d'un audit : on retape le nom du client pour confirmer. */
export function DeleteAuditForm({ auditId, clientName }: { auditId: string; clientName: string }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(deleteFieldAudit, initialFormState);

  if (!open) {
    return (
      <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(true)}>
        Supprimer l&apos;audit
      </Button>
    );
  }
  return (
    <form
      action={action}
      className="flex flex-col gap-3 rounded-(--radius-control) bg-danger/8 p-3"
    >
      <input type="hidden" name="id" value={auditId} />
      <p className="text-sm">
        Tout sera effacé définitivement : flux, notes, photos, notes vocales, irritants et idées.
      </p>
      <Field
        label={`Tapez « ${clientName} » pour confirmer`}
        htmlFor="delete-confirmation"
        error={state.fieldErrors?.confirmation}
      >
        <Input id="delete-confirmation" name="confirmation" autoComplete="off" required />
      </Field>
      <FormFeedback state={state} />
      <div className="flex flex-wrap gap-2">
        <SubmitButton variant="danger" pendingLabel="Suppression…">
          Supprimer définitivement
        </SubmitButton>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Annuler
        </Button>
      </div>
    </form>
  );
}
