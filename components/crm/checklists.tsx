"use client";

import { startTransition, useState } from "react";
import { toast } from "sonner";

import { saveCheck } from "@/app/actions/crm";
import { Checkbox } from "@/components/ui/form-controls";
import {
  checklistFor,
  PORTFOLIOS,
  type CheckAnswers,
  type Checklist,
  type PortfolioKey,
} from "@/lib/domain/crm";
import { initialFormState } from "@/lib/forms";

/**
 * Points à ne pas oublier avec un prospect. La liste du moment est ouverte, les autres se déplient.
 * Chaque case et chaque réponse s'enregistre seule.
 */
export function Checklists({
  dealId,
  portfolio,
  stage,
  checks: saved,
  folded = false,
}: {
  dealId: string;
  portfolio: PortfolioKey;
  stage: string;
  checks: CheckAnswers;
  /** Une seule ligne à déplier : le résultat de l'appel reste visible sans défiler. */
  folded?: boolean;
}) {
  const [checks, setChecks] = useState(saved);
  const current = checklistFor(portfolio, stage);
  const lists = PORTFOLIOS[portfolio].checklists ?? [];
  if (!lists.length || (folded && !current)) return null;
  // Étape sans liste (un audit déjà fait…) : tout reste consultable, replié.
  const rest = folded && current ? [current] : lists.filter((c) => c !== current);

  function save(key: string, next: { done: boolean; answer: string }) {
    const before = checks[key] ?? { done: false, answer: "" };
    if (before.done === next.done && before.answer === next.answer) return;
    setChecks((all) => ({ ...all, [key]: next }));
    const data = new FormData();
    data.set("deal_id", dealId);
    data.set("key", key);
    data.set("done", next.done ? "1" : "0");
    data.set("answer", next.answer);
    startTransition(async () => {
      const failed = (message?: string) => {
        setChecks((all) => ({ ...all, [key]: before }));
        toast.error(message ?? "Non enregistré. Vérifiez votre connexion et réessayez.");
      };
      try {
        const result = await saveCheck(initialFormState, data);
        if (result.status === "error") failed(result.message);
      } catch {
        failed();
      }
    });
  }

  const count = (list: Checklist) => {
    const done = list.items.filter((i) => checks[i.key]?.done).length;
    return `${done} sur ${list.items.length}`;
  };
  const rows = (list: Checklist) => (
    <ul className="divide-y divide-line">
      {list.items.map((item) => {
        const value = checks[item.key] ?? { done: false, answer: "" };
        return (
          <li key={item.key} className="px-4 py-2">
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <Checkbox
                checked={value.done}
                onChange={(event) =>
                  save(item.key, { done: event.target.checked, answer: value.answer })
                }
              />
              <span className="min-w-0 flex-1">{item.label}</span>
            </label>
            <input
              type="text"
              defaultValue={value.answer}
              maxLength={300}
              autoComplete="off"
              aria-label={`Réponse : ${item.label}`}
              placeholder="Noter la réponse"
              // Une réponse notée vaut une case cochée.
              onBlur={(event) => {
                const answer = event.target.value.trim();
                if (answer !== value.answer)
                  save(item.key, { done: answer ? true : value.done, answer });
              }}
              className="mb-1 ml-8 min-h-11 w-[calc(100%-2rem)] rounded-(--radius-control) border border-transparent bg-bone px-3 text-base placeholder:text-muted focus-visible:border-brand focus-visible:outline-none"
            />
          </li>
        );
      })}
    </ul>
  );

  return (
    <section>
      {current === null ? (
        <h2 className="text-lg font-semibold">Points abordés</h2>
      ) : folded ? null : (
        <>
          {" "}
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-semibold">{current.title}</h2>
            <span className="shrink-0 text-sm text-muted tabular-nums">{count(current)}</span>
          </div>
          <div className="overflow-hidden rounded-(--radius-card) border border-line bg-surface">
            {rows(current)}
          </div>
        </>
      )}
      {rest.map((list) => (
        <details
          key={list.title}
          className="mt-2 overflow-hidden rounded-(--radius-card) border border-line bg-surface"
        >
          <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-3 px-4 font-semibold">
            {list.title}
            <span className="shrink-0 text-sm font-medium text-muted tabular-nums">
              {count(list)}
            </span>
          </summary>
          <div className="border-t border-line">{rows(list)}</div>
        </details>
      ))}
    </section>
  );
}
