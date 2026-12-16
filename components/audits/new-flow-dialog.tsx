"use client";

import { X } from "lucide-react";
import { useActionState, useRef, useState } from "react";

import { createAuditFlow } from "@/app/actions/field-audits";
import { FlowIcon } from "@/components/audits/flow-icons";
import { Button } from "@/components/ui/button";
import { FormFeedback, SubmitButton } from "@/components/ui/form-controls";
import { Input } from "@/components/ui/input";
import { FLOW_KINDS, type FlowKind } from "@/lib/domain/field-audit";
import { initialFormState } from "@/lib/forms";
import { cn } from "@/lib/utils";

const SUBMIT_LABEL: Record<FlowKind, string> = {
  parcours: "Créer le parcours",
  direct: "Créer et commencer l'observation",
  journee: "Créer et lancer les relevés",
};

const DIALOG_ID = "new-flow-dialog";

/** Bouton qui ouvre le panneau « Nouveau flux » (placé où l'on veut sur la page). */
export function NewFlowButton({ floating = false }: { floating?: boolean }) {
  return (
    <Button
      type="button"
      onClick={() => (document.getElementById(DIALOG_ID) as HTMLDialogElement | null)?.showModal()}
      className={cn(floating && "w-full shadow-[0_8px_24px_rgb(7_40_32/0.18)]")}
    >
      + Nouveau flux
    </Button>
  );
}

/**
 * « Nouveau flux » : on choisit la méthode (trois cartes) et un nom. Sur téléphone, le panneau
 * monte du bas ; sur ordinateur, c'est une fenêtre au centre.
 */
export function NewFlowDialog({ auditId }: { auditId: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [kind, setKind] = useState<FlowKind>("direct");
  const [state, action] = useActionState(createAuditFlow, initialFormState);

  return (
    <>
      <dialog
        id={DIALOG_ID}
        ref={dialog}
        aria-labelledby="new-flow-title"
        className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-3xl bg-bone p-0 text-forest-deep backdrop:bg-forest-deep/45 sm:m-auto sm:max-w-3xl sm:rounded-3xl"
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current?.close();
        }}
      >
        <form
          action={action}
          className="flex flex-col gap-4 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] sm:p-7"
        >
          <span aria-hidden="true" className="mx-auto h-1.5 w-10 rounded-full bg-line sm:hidden" />
          <input type="hidden" name="audit_id" value={auditId} />
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h2 id="new-flow-title" className="font-display text-xl font-bold">
                Nouveau flux
              </h2>
              <p className="text-sm text-muted">Comment voulez-vous l&apos;analyser ?</p>
            </div>
            <button
              type="button"
              aria-label="Fermer"
              onClick={() => dialog.current?.close()}
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-line/70"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>
          <fieldset className="grid gap-2.5 sm:grid-cols-3">
            <legend className="sr-only">Méthode</legend>
            {FLOW_KINDS.map((k) => (
              <label
                key={k.key}
                className={cn(
                  "flex cursor-pointer gap-3 rounded-(--radius-card) bg-surface p-3.5 sm:flex-col",
                  kind === k.key ? "border-2 border-forest" : "border border-line",
                )}
              >
                <input
                  type="radio"
                  name="kind"
                  value={k.key}
                  checked={kind === k.key}
                  onChange={() => setKind(k.key)}
                  className="sr-only"
                />
                <span className="flex items-start justify-between gap-3">
                  <FlowIcon kind={k.key} />
                  <span
                    aria-hidden="true"
                    className={cn(
                      "order-last mt-1 hidden size-5 items-center justify-center rounded-full border-2 sm:flex",
                      kind === k.key ? "border-forest" : "border-line",
                    )}
                  >
                    {kind === k.key ? <span className="size-2.5 rounded-full bg-forest" /> : null}
                  </span>
                </span>
                <span className="flex flex-1 flex-col gap-1">
                  <span className="font-semibold">{k.title}</span>
                  <span className="text-sm text-muted">{k.description}</span>
                  <span className="text-xs text-muted">{k.example}</span>
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-1 flex size-5 shrink-0 items-center justify-center rounded-full border-2 sm:hidden",
                    kind === k.key ? "border-forest" : "border-line",
                  )}
                >
                  {kind === k.key ? <span className="size-2.5 rounded-full bg-forest" /> : null}
                </span>
              </label>
            ))}
          </fieldset>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label
              className="flex flex-1 flex-col gap-1.5 text-sm font-semibold"
              htmlFor="flow-name"
            >
              Nom du flux
              <Input
                id="flow-name"
                name="name"
                required
                maxLength={120}
                placeholder={
                  kind === "parcours"
                    ? "Ex. de la demande à la commande"
                    : kind === "journee"
                      ? "Ex. prospection de Julie"
                      : "Ex. prise en charge au comptoir"
                }
              />
            </label>
            <SubmitButton pendingLabel="Création…">{SUBMIT_LABEL[kind]}</SubmitButton>
          </div>
          <FormFeedback state={state} />
        </form>
      </dialog>
    </>
  );
}
