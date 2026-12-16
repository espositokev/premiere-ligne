import { Radio, Route, Timer } from "lucide-react";

import { cn } from "@/lib/utils";

/** Pastille d'icône de chaque méthode (parcours, direct, journée). */
export function FlowIcon({ kind, className }: { kind: string; className?: string }) {
  const Icon = kind === "parcours" ? Route : kind === "journee" ? Timer : Radio;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-(--radius-control)",
        kind === "parcours" && "bg-level-expert/12 text-level-expert",
        kind === "direct" && "bg-brand/8 text-brand",
        kind === "journee" && "bg-warning/15 text-ink",
        className,
      )}
    >
      <Icon className="size-5" />
    </span>
  );
}
