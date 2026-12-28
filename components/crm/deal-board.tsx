"use client";

import Link from "next/link";
import { startTransition, useOptimistic, useState } from "react";
import { toast } from "sonner";

import { setDealStage } from "@/app/actions/crm";
import type { Stage } from "@/lib/domain/crm";
import { initialFormState } from "@/lib/forms";
import { cn } from "@/lib/utils";

export type BoardCard = {
  id: string;
  stage: string;
  title: string;
  detail: string | null;
  due: string;
  late: boolean;
};

/** Vue par étapes (ordinateur) : une carte se glisse d'une colonne à l'autre. */
export function DealBoard({ stages, cards }: { stages: readonly Stage[]; cards: BoardCard[] }) {
  const [shown, move] = useOptimistic(cards, (list, change: { id: string; stage: string }) =>
    list.map((c) => (c.id === change.id ? { ...c, stage: change.stage } : c)),
  );
  const [over, setOver] = useState<string | null>(null);

  function drop(id: string, stage: string) {
    setOver(null);
    const card = shown.find((c) => c.id === id);
    if (!card || card.stage === stage) return;
    const data = new FormData();
    data.set("deal_id", id);
    data.set("stage", stage);
    startTransition(async () => {
      move({ id, stage });
      const result = await setDealStage(initialFormState, data);
      if (result.status === "success") toast.success(result.message);
      else toast.error(result.message);
    });
  }

  return (
    <div className="overflow-x-auto pb-3 xl:relative xl:left-1/2 xl:w-[min(84rem,calc(100vw-12rem))] xl:-translate-x-1/2">
      <div
        className="grid gap-2"
        style={{ gridTemplateColumns: `repeat(${stages.length}, minmax(8.5rem, 1fr))` }}
      >
        {stages.map((stage) => {
          const list = shown.filter((c) => c.stage === stage.key);
          return (
            <section
              key={stage.key}
              aria-label={stage.label}
              onDragOver={(event) => {
                event.preventDefault();
                setOver(stage.key);
              }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null))
                  setOver(null);
              }}
              onDrop={(event) => {
                event.preventDefault();
                drop(event.dataTransfer.getData("text/plain"), stage.key);
              }}
              className={cn(
                "flex min-h-48 flex-col gap-2.5 rounded-(--radius-card) p-1.5 transition-colors duration-100",
                over === stage.key && "bg-brand/8",
              )}
            >
              <h2 className="flex min-h-12 items-end justify-between gap-2 border-b-2 border-brand pb-2 font-sans text-sm font-semibold">
                {stage.label}
                <span className="font-medium text-muted tabular-nums">{list.length}</span>
              </h2>
              {list.map((card) => (
                <Link
                  key={card.id}
                  href={`/admin/fiches/${card.id}`}
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.setData("text/plain", card.id);
                    event.dataTransfer.effectAllowed = "move";
                  }}
                  className="flex cursor-grab flex-col gap-0.5 rounded-(--radius-card) border border-line bg-surface p-3 transition-colors duration-100 hover:border-brand active:cursor-grabbing"
                >
                  <span className="font-semibold break-words">{card.title}</span>
                  {card.detail ? (
                    <span className="line-clamp-2 text-sm text-muted">{card.detail}</span>
                  ) : null}
                  <span
                    className={cn(
                      "mt-1 text-sm font-semibold",
                      card.late ? "text-danger" : "text-link",
                    )}
                  >
                    {card.due}
                  </span>
                </Link>
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}
