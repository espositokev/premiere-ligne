"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

/**
 * Carte d'une compétence. Sur téléphone, elle s'ouvre d'un geste : on voit d'abord l'essentiel
 * (moyenne, sous-compétences à travailler), le détail un niveau plus bas. Sur ordinateur, tout
 * est ouvert : la place ne manque pas.
 */
export function CompetencyCard({ header, children }: { header: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div className="overflow-hidden rounded-(--radius-card) border border-line bg-surface">
      <h4 className="m-0">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((v) => !v)}
          className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-100 active:bg-bone md:pointer-events-none md:border-b md:border-line"
        >
          <span className="min-w-0 flex-1">{header}</span>
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "size-5 shrink-0 text-subtle transition-transform duration-200 ease-out motion-reduce:transition-none md:hidden",
              open && "rotate-180",
            )}
          />
        </button>
      </h4>
      <div id={id} className={cn("border-t border-line md:block md:border-t-0", !open && "hidden")}>
        {children}
      </div>
    </div>
  );
}
