"use client";

import { useState } from "react";

import { closeAsClient, setDealStage } from "@/app/actions/crm";
import { Button } from "@/components/ui/button";
import type { DealStatus, Stage } from "@/lib/domain/crm";
import { cn } from "@/lib/utils";

import { ActionButton } from "./action-form";

const RECALLS = [
  { months: "3", label: "3 mois" },
  { months: "6", label: "6 mois" },
  { months: "12", label: "1 an" },
];

/** Avancement d'un dossier : étape suivante en un appui, toute autre étape en deux. */
export function StageControl({
  dealId,
  stages,
  current,
  status,
}: {
  dealId: string;
  stages: readonly Stage[];
  current: string;
  status: DealStatus;
}) {
  const [open, setOpen] = useState<"stages" | "close" | null>(null);
  // Étape d'avant, pour revenir en arrière après une erreur de doigt.
  const [previous, setPrevious] = useState<string | null>(null);
  const index = stages.findIndex((s) => s.key === current);
  const next = stages[index + 1];
  const active = status === "en_cours";
  const last = active && !next;
  const remember = () => setPrevious(current);
  const close = () => setOpen(null);

  return (
    <div className="flex flex-col gap-3">
      <div aria-hidden="true" className="flex gap-1">
        {stages.map((s, i) => (
          <span
            key={s.key}
            className={cn(
              "h-1.5 flex-1 rounded-full",
              i <= index && status !== "perdu" ? "bg-brand" : "bg-line",
            )}
          />
        ))}
      </div>
      <p className="flex items-baseline justify-between gap-3">
        <strong className="font-semibold">
          {status === "perdu"
            ? "Perdu"
            : status === "client"
              ? "Dans le fichier clients"
              : stages[index]?.label}
        </strong>
        <span className="text-sm text-muted">
          {active
            ? `étape ${index + 1} sur ${stages.length}`
            : `dernière étape : ${stages[index]?.label.toLowerCase()}`}
        </span>
      </p>
      <div className="flex flex-wrap gap-2">
        {active && next ? (
          <ActionButton
            action={setDealStage}
            values={{ deal_id: dealId, stage: next.key }}
            onSubmitted={remember}
            onDone={close}
          >
            Passer à : {next.label}
          </ActionButton>
        ) : null}
        {last ? (
          <Button
            type="button"
            variant="outline"
            aria-expanded={open === "close"}
            onClick={() => setOpen(open === "close" ? null : "close")}
          >
            Ranger dans les clients
          </Button>
        ) : null}
        <Button
          type="button"
          variant="ghost"
          aria-expanded={open === "stages"}
          onClick={() => setOpen(open === "stages" ? null : "stages")}
        >
          {active ? "Autre étape" : "Reprendre ce dossier"}
        </Button>
        {previous && previous !== current && active ? (
          <ActionButton
            action={setDealStage}
            values={{ deal_id: dealId, stage: previous }}
            variant="ghost"
            onDone={() => setPrevious(null)}
          >
            Annuler le changement
          </ActionButton>
        ) : null}
      </div>
      {open === "close" ? (
        <div className="rounded-(--radius-card) border border-line bg-surface p-4">
          <p className="font-semibold">Quand le recontacter ?</p>
          <p className="mt-1 text-sm text-muted">
            Il reviendra tout seul dans « Aujourd&apos;hui ».
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {RECALLS.map((r) => (
              <ActionButton
                key={r.months}
                action={closeAsClient}
                values={{ deal_id: dealId, months: r.months }}
                className="w-full"
                onDone={close}
              >
                {r.label}
              </ActionButton>
            ))}
          </div>
        </div>
      ) : null}
      {open === "stages" ? (
        <div className="flex flex-wrap gap-2 rounded-(--radius-card) border border-line bg-surface p-4">
          {stages.map((s) =>
            s.key === current && active ? null : (
              <ActionButton
                key={s.key}
                action={setDealStage}
                values={{ deal_id: dealId, stage: s.key }}
                size="sm"
                onSubmitted={remember}
                onDone={close}
              >
                {s.label}
              </ActionButton>
            ),
          )}
          {status === "perdu" ? null : (
            <ActionButton
              action={setDealStage}
              values={{ deal_id: dealId, stage: "perdu" }}
              size="sm"
              variant="ghost"
              onDone={close}
            >
              Perdu : arrêter les relances
            </ActionButton>
          )}
        </div>
      ) : null}
    </div>
  );
}
