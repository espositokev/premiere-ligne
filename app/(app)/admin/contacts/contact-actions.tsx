"use client";

import { useActionState } from "react";

import { deleteGuideContact, setGuideContactCalled } from "@/app/actions/guide";
import { Button } from "@/components/ui/button";
import { ConfirmSubmitButton, FormFeedback, SubmitButton } from "@/components/ui/form-controls";
import { initialFormState } from "@/lib/forms";

export function ContactActions({
  id,
  href,
  hrefLabel,
  called,
}: {
  id: string;
  /** Lien pour joindre la personne ; vide si elle n'a pas donné son accord. */
  href: string | null;
  hrefLabel: string;
  called: boolean;
}) {
  const [callState, callAction] = useActionState(setGuideContactCalled, initialFormState);
  const [deleteState, deleteAction] = useActionState(deleteGuideContact, initialFormState);

  return (
    <div className="flex shrink-0 flex-col gap-2 sm:items-end">
      <div className="flex flex-wrap items-center gap-2 sm:flex-row-reverse">
        {href ? (
          <>
            {called ? null : (
              <Button asChild size="sm" variant="secondary">
                <a href={href}>{hrefLabel}</a>
              </Button>
            )}
            <form action={callAction}>
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="called" value={called ? "0" : "1"} />
              <SubmitButton variant="outline" size="sm" pendingLabel="…">
                {called ? "À rappeler" : "C'est fait"}
              </SubmitButton>
            </form>
          </>
        ) : null}
        <form action={deleteAction}>
          <input type="hidden" name="id" value={id} />
          <ConfirmSubmitButton label="Supprimer" confirmLabel="Confirmer" variant="ghost" />
        </form>
      </div>
      <FormFeedback state={callState} />
      <FormFeedback state={deleteState} />
    </div>
  );
}
