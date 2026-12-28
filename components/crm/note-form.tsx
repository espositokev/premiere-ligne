"use client";

import { addNote } from "@/app/actions/crm";
import { Textarea } from "@/components/ui/input";

import { ActionForm } from "./action-form";

export function NoteForm({ dealId }: { dealId: string }) {
  return (
    <ActionForm
      action={addNote}
      hidden={{ deal_id: dealId }}
      submitLabel="Ajouter la note"
      resetOnSuccess
      className="gap-3"
    >
      <Textarea
        name="content"
        aria-label="Nouvelle note"
        rows={3}
        maxLength={4000}
        placeholder="Ce qu'il a dit, ce qu'il faut retenir…"
      />
    </ActionForm>
  );
}
