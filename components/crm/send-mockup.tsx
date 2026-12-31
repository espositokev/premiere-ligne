"use client";

import { ExternalLink, Mail, MessageSquareText } from "lucide-react";
import { useState } from "react";

import { setDealStage } from "@/app/actions/crm";
import { CopyButton } from "@/components/audits/copy-button";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/form-controls";
import { Input, Textarea } from "@/components/ui/input";
import { emptySlots } from "@/lib/domain/sales-script";
import { isMobile, smsHref } from "@/lib/domain/phone";

import { ActionButton } from "./action-form";

/** Envoi de la maquette : un SMS ou un email déjà écrit, relu puis envoyé depuis le téléphone. */
export function SendMockup({
  dealId,
  url,
  message,
  phone,
  email,
  sent,
  callback = null,
}: {
  dealId: string;
  url: string;
  message: string;
  /** Portable connu, vide si on n'a qu'un fixe. */
  phone: string;
  email: string | null;
  /** La maquette est déjà partie : on peut la renvoyer, sans changer d'étape. */
  sent: boolean;
  /** Heure de rappel annoncée au client, « 14 h 30 ». */
  callback?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [number, setNumber] = useState(phone);
  const [text, setText] = useState(message);
  const missing = emptySlots(text);

  if (!open) {
    return (
      <div>
        <Button type="button" variant="secondary" onClick={() => setOpen(true)}>
          <MessageSquareText aria-hidden="true" />
          {sent ? "Renvoyer la maquette" : "Envoyer la maquette"}
        </Button>
      </div>
    );
  }
  return (
    <section className="flex flex-col gap-4 rounded-(--radius-card) border border-line bg-surface p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Envoyer la maquette</h2>
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Fermer
        </Button>
      </div>
      <p>
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-2 font-semibold text-link hover:underline"
        >
          <ExternalLink aria-hidden="true" className="size-4" />
          Vérifier que le lien s&apos;ouvre
        </a>
      </p>
      <Field
        label="Son portable"
        htmlFor="mockup-phone"
        hint={
          number.trim() && !isMobile(number)
            ? "Ce numéro n'est pas un portable français : il ne recevra peut-être pas de SMS."
            : undefined
        }
      >
        <Input
          id="mockup-phone"
          type="tel"
          value={number}
          onChange={(event) => setNumber(event.target.value)}
          placeholder="06 12 34 56 78"
          autoComplete="off"
        />
      </Field>
      <Field label="Message" htmlFor="mockup-text">
        <Textarea
          id="mockup-text"
          rows={6}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        {number.trim() && !missing.length ? (
          <Button asChild>
            <a href={smsHref(number, text)}>
              <MessageSquareText aria-hidden="true" />
              Ouvrir le SMS
            </a>
          </Button>
        ) : null}
        {email && !missing.length ? (
          <Button asChild variant="outline">
            <a
              href={`mailto:${email}?subject=${encodeURIComponent("Votre site internet")}&body=${encodeURIComponent(text)}`}
            >
              <Mail aria-hidden="true" />
              Par email
            </a>
          </Button>
        ) : null}
        {missing.length ? (
          <p className="text-sm">
            Avant l&apos;envoi, il manque dans le message : <strong>{missing.join(", ")}</strong>.
          </p>
        ) : (
          <CopyButton
            text={text}
            label="Copier le message"
            success="Message copié"
            failure="La copie a échoué. Réessayez."
            variant="outline"
          />
        )}
      </div>
      {sent ? null : (
        <div className="border-t border-line pt-4">
          <p className="mb-3 text-sm text-muted">
            Une fois le message parti, l&apos;étape change et le rappel se programme{" "}
            {callback ? `à ${callback}` : "2 h plus tard"}.
          </p>
          <ActionButton
            action={setDealStage}
            values={{ deal_id: dealId, stage: "maquette" }}
            onDone={() => setOpen(false)}
          >
            C&apos;est envoyé
          </ActionButton>
        </div>
      )}
    </section>
  );
}
