import { ChevronRight, FilePen, MessageCircleQuestion, UserRoundSearch } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import { SwipeRow } from "./swipe-row";

export type TodayItem = {
  key: string;
  kind: "report" | "follow" | "request";
  title: string;
  detail: string;
  /** Mot court à droite (retard, action). */
  aside: string;
  urgent?: boolean;
  href: string;
};

const ACTIONS = { report: "Rédiger", follow: "Planifier", request: "Répondre" } as const;

const ICONS = {
  report: FilePen,
  follow: UserRoundSearch,
  request: MessageCircleQuestion,
} as const;

/**
 * « À faire » du manager : une seule liste, la plus urgente en premier. Chaque ligne est une
 * action précise (rédiger, planifier, répondre), avec un retour immédiat à l'appui.
 */
export function TodayList({ items, empty }: { items: TodayItem[]; empty: ReactNode }) {
  if (!items.length) {
    return (
      <div className="rounded-(--radius-card) border border-line bg-surface px-5 py-6 text-muted">
        {empty}
      </div>
    );
  }
  return (
    <ul className="pl-stagger divide-y divide-line overflow-hidden rounded-(--radius-card) border border-line bg-surface">
      {items.map((item) => {
        const Icon = ICONS[item.kind];
        return (
          <li key={item.key}>
            <SwipeRow
              href={item.href}
              action={ACTIONS[item.kind]}
              className="relative flex min-h-16 items-center gap-3 bg-surface px-4 py-3 transition-[background-color,transform] duration-100 ease-out hover:bg-bone active:bg-bone"
            >
              <span
                className={cn(
                  "inline-flex size-10 shrink-0 items-center justify-center rounded-full",
                  item.urgent ? "bg-danger/10 text-danger" : "bg-brand/[0.06] text-brand",
                )}
              >
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold tracking-[-0.005em]">
                  {item.title}
                </span>
                <span className="block truncate text-sm text-muted">{item.detail}</span>
              </span>
              <span
                className={cn(
                  "shrink-0 text-sm font-semibold tabular-nums",
                  item.urgent ? "text-danger" : "text-link",
                )}
              >
                {item.aside}
              </span>
              <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-subtle" />
            </SwipeRow>
          </li>
        );
      })}
    </ul>
  );
}
