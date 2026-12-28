"use client";

import { startTransition, useActionState, useState } from "react";

import { logCall } from "@/app/actions/crm";
import { Button } from "@/components/ui/button";
import { Field, FormFeedback } from "@/components/ui/form-controls";
import { Input, Textarea } from "@/components/ui/input";
import type { CallOutcome } from "@/lib/domain/crm";
import { initialFormState } from "@/lib/forms";
import { cn } from "@/lib/utils";

const OUTCOMES: { key: CallOutcome; label: string; hint: string }[] = [
  { key: "sans_reponse", label: "Pas de réponse", hint: "On réessaie" },
  { key: "a_rappeler", label: "À rappeler", hint: "Il a répondu" },
  { key: "rendez_vous", label: "Rendez-vous", hint: "Date fixée" },
  { key: "pas_interesse", label: "Pas intéressé", hint: "On classe" },
];
const DATE_LABEL = {
  sans_reponse: "Prochaine relance",
  a_rappeler: "Le rappeler le",
  rendez_vous: "Rendez-vous le",
} as const;

/** Noter un appel en quelques secondes : un résultat, une date déjà proposée, une note si besoin. */
export function CallForm({
  dealId,
  back,
  suggested,
}: {
  dealId: string;
  back: "fiche" | "jour";
  suggested: Record<CallOutcome, string | null>;
}) {
  const [state, dispatch, pending] = useActionState(logCall, initialFormState);
  const [outcome, setOutcome] = useState<CallOutcome>("sans_reponse");
  const [on, setOn] = useState(suggested.sans_reponse ?? "");
  const errors = state.fieldErrors ?? {};

  return (
    <form
      action={dispatch}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => dispatch(data));
      }}
      className="flex flex-col gap-6"
    >
      <input type="hidden" name="deal_id" value={dealId} />
      <input type="hidden" name="retour" value={back} />
      <fieldset>
        <legend className="mb-3 text-lg font-semibold">Comment ça s&apos;est passé ?</legend>
        <div className="grid grid-cols-2 gap-2.5">
          {OUTCOMES.map((o) => (
            <label
              key={o.key}
              className={cn(
                "flex min-h-16 cursor-pointer flex-col justify-center rounded-(--radius-card) border-2 bg-surface px-4 py-2.5 transition-colors duration-100",
                "has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-brand/25",
                outcome === o.key ? "border-brand bg-fluo/20" : "border-line hover:border-brand/40",
              )}
            >
              <input
                type="radio"
                name="outcome"
                value={o.key}
                checked={outcome === o.key}
                onChange={() => {
                  setOutcome(o.key);
                  setOn(suggested[o.key] ?? "");
                }}
                className="sr-only"
              />
              <span className="font-semibold">{o.label}</span>
              <span className="text-sm text-muted">{o.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {outcome === "pas_interesse" ? (
        <p className="text-muted">
          La fiche passe dans les perdus et les relances s&apos;arrêtent. Vous pourrez la reprendre.
        </p>
      ) : (
        <div className="grid grid-cols-[1fr_8rem] gap-3">
          <Field label={DATE_LABEL[outcome]} htmlFor="call-on" error={errors.on}>
            <Input
              id="call-on"
              name="on"
              type="date"
              required
              value={on}
              onChange={(event) => setOn(event.target.value)}
            />
          </Field>
          {outcome === "sans_reponse" ? null : (
            <Field label="Heure" htmlFor="call-at" error={errors.at}>
              <Input id="call-at" name="at" type="time" />
            </Field>
          )}
        </div>
      )}
      <Field label="Une note (facultatif)" htmlFor="call-note" error={errors.note}>
        <Textarea
          id="call-note"
          name="note"
          rows={3}
          maxLength={4000}
          placeholder="Ce qu'il a dit, avec ses mots"
        />
      </Field>
      <FormFeedback state={state} />
      <Button type="submit" size="lg" disabled={pending} aria-busy={pending}>
        {pending ? "Enregistrement…" : "Enregistrer"}
      </Button>
    </form>
  );
}
