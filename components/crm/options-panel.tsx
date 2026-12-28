"use client";

import { useState } from "react";

import { addOption, deleteCrmItem, toggleOption } from "@/app/actions/crm";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/form-controls";
import { Input } from "@/components/ui/input";
import { formatEuros } from "@/lib/domain/crm";
import { cn } from "@/lib/utils";

import { ActionButton, ActionForm, DeleteButton } from "./action-form";

type Option = {
  id: string;
  title: string;
  days: number | null;
  price: number;
  gain: string | null;
  chosen: boolean;
};

/** Pistes proposées après l'audit ; celles que le client choisit alimentent le devis. */
export function OptionsPanel({ dealId, options }: { dealId: string; options: Option[] }) {
  const [adding, setAdding] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      {options.length ? (
        <ul className="divide-y divide-line overflow-hidden rounded-(--radius-card) border border-line bg-surface">
          {options.map((o) => (
            <li
              key={o.id}
              className={cn("flex flex-col gap-2 px-4 py-3", o.chosen && "bg-fluo/20")}
            >
              <div>
                <p className="font-semibold break-words">{o.title}</p>
                <p className="text-sm text-muted">
                  {[
                    `${formatEuros(o.price)} HT`,
                    o.days
                      ? `${String(o.days).replace(".", ",")} jour${o.days >= 2 ? "s" : ""}`
                      : null,
                    o.gain,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <ActionButton
                  action={toggleOption}
                  values={{ id: o.id, chosen: o.chosen ? "0" : "1" }}
                  size="sm"
                  variant={o.chosen ? "ghost" : "outline"}
                >
                  {o.chosen ? "Retirer du choix" : "Choisie par le client"}
                </ActionButton>
                <DeleteButton action={deleteCrmItem} values={{ id: o.id, kind: "option" }} />
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      {adding ? (
        <div className="rounded-(--radius-card) border border-line bg-surface p-4">
          <ActionForm
            action={addOption}
            hidden={{ deal_id: dealId }}
            submitLabel="Ajouter la piste"
            onDone={() => setAdding(false)}
          >
            {(errors) => (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Piste"
                  htmlFor="option-title"
                  error={errors.title}
                  className="sm:col-span-2"
                >
                  <Input
                    id="option-title"
                    name="title"
                    maxLength={160}
                    required
                    autoFocus
                    placeholder="Devis préparés automatiquement"
                  />
                </Field>
                <Field label="Prix HT" htmlFor="option-price" error={errors.price}>
                  <Input id="option-price" name="price" inputMode="decimal" required />
                </Field>
                <Field label="Jours de travail" htmlFor="option-days" error={errors.days}>
                  <Input id="option-days" name="days" inputMode="decimal" />
                </Field>
                <Field
                  label="Gain attendu"
                  htmlFor="option-gain"
                  error={errors.gain}
                  className="sm:col-span-2"
                >
                  <Input
                    id="option-gain"
                    name="gain"
                    maxLength={200}
                    placeholder="6 h par semaine"
                  />
                </Field>
              </div>
            )}
          </ActionForm>
        </div>
      ) : null}
      <div>
        <Button
          type="button"
          variant={adding ? "ghost" : "outline"}
          onClick={() => setAdding(!adding)}
        >
          {adding ? "Fermer" : "Ajouter une piste"}
        </Button>
      </div>
    </div>
  );
}
