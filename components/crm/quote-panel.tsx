"use client";

import { useState } from "react";

import { addQuote, answerQuote, deleteCrmItem } from "@/app/actions/crm";
import { CopyButton } from "@/components/audits/copy-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/form-controls";
import { Input } from "@/components/ui/input";
import {
  formatDay,
  formatEuros,
  quoteTotal,
  type QuoteLine,
  type QuoteStatus,
} from "@/lib/domain/crm";

import { ActionButton, ActionForm, DeleteButton } from "./action-form";

type Quote = { id: string; label: string; amount: number; sentOn: string; status: QuoteStatus };

const STATUS = {
  envoye: { label: "En attente", tone: "neutral" },
  accepte: { label: "Accepté", tone: "accent" },
  refuse: { label: "Refusé", tone: "muted" },
} as const;

/** Devis d'un dossier : on le prépare ici, on le fait dans Indy, on suit la réponse ici. */
export function QuotePanel({
  dealId,
  quotes,
  lines,
  text,
  missing,
  today,
}: {
  dealId: string;
  quotes: Quote[];
  lines: QuoteLine[];
  text: string;
  /** Coordonnées qui manquent pour faire le devis. */
  missing: string[];
  today: string;
}) {
  const [open, setOpen] = useState<"prepare" | "track" | null>(null);
  const total = quoteTotal(lines);

  return (
    <div className="flex flex-col gap-3">
      {quotes.length ? (
        <ul className="divide-y divide-line overflow-hidden rounded-(--radius-card) border border-line bg-surface">
          {quotes.map((q) => (
            <li key={q.id} className="flex flex-col gap-3 px-4 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold break-words">{q.label}</p>
                  <p className="text-sm text-muted">
                    {formatEuros(q.amount)} HT, envoyé le {formatDay(q.sentOn, today)}
                  </p>
                </div>
                <Badge tone={STATUS[q.status].tone}>{STATUS[q.status].label}</Badge>
              </div>
              <div className="flex flex-wrap gap-2">
                {q.status === "envoye" ? (
                  <>
                    <ActionButton
                      action={answerQuote}
                      values={{ deal_id: dealId, id: q.id, status: "accepte" }}
                      size="sm"
                    >
                      Accepté
                    </ActionButton>
                    <ActionButton
                      action={answerQuote}
                      values={{ deal_id: dealId, id: q.id, status: "refuse" }}
                      size="sm"
                      variant="ghost"
                    >
                      Refusé
                    </ActionButton>
                  </>
                ) : null}
                <DeleteButton action={deleteCrmItem} values={{ id: q.id, kind: "quote" }} />
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {open === "prepare" ? (
        <div className="flex flex-col gap-4 rounded-(--radius-card) border border-line bg-surface p-4">
          {lines.length ? (
            <ul className="flex flex-col gap-1.5">
              {lines.map((l) => (
                <li key={l.label} className="flex justify-between gap-4">
                  <span>{l.label}</span>
                  <span className="shrink-0 tabular-nums">{formatEuros(l.amount)}</span>
                </li>
              ))}
              <li className="flex justify-between gap-4 border-t border-line pt-1.5 font-semibold">
                <span>Total HT</span>
                <span className="tabular-nums">{formatEuros(total)}</span>
              </li>
            </ul>
          ) : null}
          {missing.length ? (
            <p className="text-sm text-muted">Il manque sur la fiche : {missing.join(", ")}.</p>
          ) : null}
          <p className="text-sm text-muted">
            Copiez ces informations dans un nouveau devis Indy, envoyez-le, puis revenez le noter.
          </p>
          <div className="flex flex-wrap gap-2">
            <CopyButton
              text={text}
              label="Copier pour Indy"
              success="Copié : collez-le dans votre devis Indy"
              failure="La copie a échoué. Réessayez."
            />
            <Button type="button" variant="outline" onClick={() => setOpen("track")}>
              Le devis est envoyé
            </Button>
          </div>
        </div>
      ) : null}

      {open === "track" ? (
        <div className="rounded-(--radius-card) border border-line bg-surface p-4">
          <ActionForm
            action={addQuote}
            hidden={{ deal_id: dealId }}
            submitLabel="Suivre ce devis"
            onDone={() => setOpen(null)}
          >
            {(errors) => (
              <>
                <Field label="Devis pour" htmlFor="quote-label" error={errors.label}>
                  <Input
                    id="quote-label"
                    name="label"
                    maxLength={160}
                    required
                    defaultValue={lines
                      .filter((l) => l.amount >= 0)
                      .map((l) => l.label)
                      .join(", ")
                      .slice(0, 160)}
                  />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Montant HT" htmlFor="quote-amount" error={errors.amount}>
                    <Input
                      id="quote-amount"
                      name="amount"
                      inputMode="decimal"
                      required
                      defaultValue={total > 0 ? String(total).replace(".", ",") : ""}
                    />
                  </Field>
                  <Field label="Envoyé le" htmlFor="quote-sent" error={errors.sent_on}>
                    <Input
                      id="quote-sent"
                      name="sent_on"
                      type="date"
                      required
                      defaultValue={today}
                    />
                  </Field>
                </div>
                <p className="text-sm text-muted">
                  Sans réponse, la relance arrive toute seule dans « Aujourd&apos;hui » 3 jours
                  après l&apos;envoi, puis 7.
                </p>
              </>
            )}
          </ActionForm>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {open === null ? (
          <>
            <Button type="button" variant="outline" onClick={() => setOpen("prepare")}>
              Préparer un devis
            </Button>
            <Button type="button" variant="ghost" onClick={() => setOpen("track")}>
              Noter un devis envoyé
            </Button>
          </>
        ) : (
          <Button type="button" variant="ghost" onClick={() => setOpen(null)}>
            Fermer
          </Button>
        )}
      </div>
    </div>
  );
}
