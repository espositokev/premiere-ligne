"use client";

import { Download } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";

import { requestGuide, type GuideFormState } from "@/app/actions/guide";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, FormFeedback, SubmitButton } from "@/components/ui/form-controls";
import { Input } from "@/components/ui/input";
import { fr } from "@/lib/i18n/fr";

const copy = fr.guide;
const initialState: GuideFormState = { status: "idle" };

export function GuideForm() {
  const [state, action] = useActionState(requestGuide, initialState);
  const readyRef = useRef<HTMLHeadingElement>(null);
  const ready = Boolean(state.downloadUrl);

  // Le formulaire laisse la place au bouton de téléchargement : on y amène le lecteur d'écran.
  useEffect(() => {
    if (ready) readyRef.current?.focus();
  }, [ready]);

  const field = (name: string) => ({
    id: name,
    name,
    defaultValue: state.values?.[name],
    "aria-invalid": state.fieldErrors?.[name] ? true : undefined,
    "aria-describedby": state.fieldErrors?.[name] ? `${name}-error` : undefined,
  });

  if (state.downloadUrl) {
    return (
      <div className="rounded-2xl bg-surface p-6 text-ink sm:p-8">
        <h2 ref={readyRef} tabIndex={-1} className="text-2xl font-semibold outline-none">
          {copy.readyTitle}
        </h2>
        <p className="mt-3 leading-7 text-muted">{copy.readyText}</p>
        <Button asChild size="lg" className="mt-6 w-full">
          <a href={state.downloadUrl}>
            <Download aria-hidden="true" />
            {copy.download}
          </a>
        </Button>
        <p className="mt-6 text-sm text-muted">
          {copy.question}{" "}
          <a
            href={fr.contact.phoneHref}
            className="font-semibold whitespace-nowrap text-link underline"
          >
            {fr.contact.phone}
          </a>
          .
        </p>
      </div>
    );
  }

  return (
    <form
      // Repart des valeurs saisies après une erreur (React vide le formulaire à chaque envoi).
      key={JSON.stringify(state.values ?? null)}
      action={action}
      noValidate
      className="flex flex-col gap-4 rounded-2xl bg-surface p-6 text-ink sm:p-8"
    >
      <div>
        <h2 className="text-2xl font-semibold">{copy.formTitle}</h2>
        <p className="mt-1 text-muted">{copy.formLead}</p>
      </div>
      <FormFeedback state={state} toastOnSuccess={false} />
      <Field label={copy.firstName} htmlFor="first_name" error={state.fieldErrors?.first_name}>
        <Input {...field("first_name")} autoComplete="given-name" required maxLength={80} />
      </Field>
      <Field label={copy.company} htmlFor="company" error={state.fieldErrors?.company}>
        <Input {...field("company")} autoComplete="organization" required maxLength={120} />
      </Field>
      <Field label={copy.email} htmlFor="email" error={state.fieldErrors?.email}>
        <Input {...field("email")} type="email" autoComplete="email" required maxLength={254} />
      </Field>
      <Field label={copy.phone} htmlFor="phone" error={state.fieldErrors?.phone}>
        <Input {...field("phone")} type="tel" autoComplete="tel" maxLength={30} />
      </Field>
      <div aria-hidden="true" className="absolute -left-[9999px]">
        <label htmlFor="website">Ne pas remplir</label>
        <input id="website" name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <label className="flex items-start gap-3 text-sm leading-relaxed">
        <Checkbox
          name="consent"
          defaultChecked={state.values?.consent === "on"}
          className="mt-0.5"
        />
        <span>{copy.consent}</span>
      </label>
      <SubmitButton size="lg" className="w-full" pendingLabel={copy.pending}>
        {copy.submit}
      </SubmitButton>
      <p className="text-xs leading-relaxed text-muted">
        {copy.privacyStart}{" "}
        <Link href="/confidentialite" className="underline">
          {copy.privacyLink}
        </Link>
      </p>
    </form>
  );
}
