"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  type ComponentProps,
  type ReactNode,
} from "react";

import { Button } from "@/components/ui/button";
import { ConfirmSubmitButton, FormFeedback } from "@/components/ui/form-controls";
import { initialFormState, type FormState } from "@/lib/forms";
import { cn } from "@/lib/utils";

type Action = (prev: FormState, formData: FormData) => Promise<FormState>;

function Hidden({ values }: { values: Record<string, string> }) {
  return Object.entries(values).map(([name, value]) => (
    <input key={name} type="hidden" name={name} value={value} />
  ));
}

/**
 * Formulaire de la fiche client. Après une erreur, ce qui a été tapé reste en place (React vide
 * sinon le formulaire à chaque envoi) ; après une réussite, il se vide si `resetOnSuccess`.
 */
export function ActionForm({
  action,
  hidden = {},
  submitLabel,
  pendingLabel = "Enregistrement…",
  submitVariant = "secondary",
  resetOnSuccess = false,
  inline = false,
  onDone,
  className,
  children,
}: {
  action: Action;
  hidden?: Record<string, string>;
  submitLabel: string;
  pendingLabel?: string;
  submitVariant?: ComponentProps<typeof Button>["variant"];
  resetOnSuccess?: boolean;
  inline?: boolean;
  onDone?: () => void;
  className?: string;
  children: ReactNode | ((errors: Record<string, string>) => ReactNode);
}) {
  const [state, dispatch, pending] = useActionState(action, initialFormState);
  const form = useRef<HTMLFormElement>(null);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (state.status !== "success") return;
    if (resetOnSuccess) form.current?.reset();
    done.current?.();
  }, [state, resetOnSuccess]);

  return (
    <form
      ref={form}
      action={dispatch}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => dispatch(data));
      }}
      className={cn(inline ? "flex items-start gap-2" : "flex flex-col gap-4", className)}
    >
      <Hidden values={hidden} />
      {typeof children === "function" ? children(state.fieldErrors ?? {}) : children}
      <FormFeedback state={state} />
      <div className={inline ? "shrink-0" : undefined}>
        <Button type="submit" variant={submitVariant} disabled={pending} aria-busy={pending}>
          {pending ? pendingLabel : submitLabel}
        </Button>
      </div>
    </form>
  );
}

/** Une action en un bouton (choisir une piste, passer à l'étape suivante…). */
export function ActionButton({
  action,
  values,
  children,
  variant = "outline",
  size = "default",
  className,
  onSubmitted,
  onDone,
}: {
  action: Action;
  values: Record<string, string>;
  children: ReactNode;
  variant?: ComponentProps<typeof Button>["variant"];
  size?: ComponentProps<typeof Button>["size"];
  className?: string;
  /** Au moment de l'appui. */
  onSubmitted?: () => void;
  /** Une fois l'action réussie. */
  onDone?: () => void;
}) {
  const [state, dispatch, pending] = useActionState(action, initialFormState);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (state.status === "success") done.current?.();
  }, [state]);
  return (
    <form action={dispatch} onSubmit={onSubmitted} className={className}>
      <Hidden values={values} />
      <Button
        type="submit"
        variant={variant}
        size={size}
        disabled={pending}
        aria-busy={pending}
        className={className ? "w-full" : undefined}
      >
        {children}
      </Button>
      <FormFeedback state={state} />
    </form>
  );
}

/** Suppression en deux appuis. */
export function DeleteButton({
  action,
  values,
  label = "Supprimer",
}: {
  action: Action;
  values: Record<string, string>;
  label?: string;
}) {
  const [state, dispatch] = useActionState(action, initialFormState);
  return (
    <form action={dispatch} className="[&_button]:text-muted">
      <Hidden values={values} />
      <ConfirmSubmitButton label={label} confirmLabel="Confirmer" variant="ghost" />
      <FormFeedback state={state} />
    </form>
  );
}
