import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import type { Trend } from "@/lib/domain/evaluation";
import { CountUp } from "@/components/ui/count-up";
import { cn } from "@/lib/utils";

const SEGMENTS = 10;

/**
 * Le chiffre qui compte, en grand, sur fond vert : sa valeur, son évolution et une jauge en
 * segments. Les autres indicateurs vont dans une bande discrète en dessous (StatStrip).
 */
export function HeroStat({
  label,
  value,
  share,
  change,
  children,
}: {
  label: string;
  value: string;
  /** Remplissage de la jauge, de 0 à 100 (null : pas de jauge). */
  share: number | null;
  change?: { label: string; direction: Trend; since: string } | null;
  children?: ReactNode;
}) {
  const filled =
    share === null ? 0 : Math.round((Math.max(0, Math.min(100, share)) / 100) * SEGMENTS);
  const Arrow =
    change?.direction === "up"
      ? ArrowUpRight
      : change?.direction === "down"
        ? ArrowDownRight
        : ArrowRight;
  return (
    <section className="flex flex-col gap-4 rounded-3xl bg-forest p-5 text-on-forest sm:p-6">
      <p className="text-sm font-semibold text-fluo">{label}</p>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <p className="font-display text-5xl leading-none font-bold tracking-[-0.03em] tabular-nums sm:text-6xl">
          <CountUp value={value} />
        </p>
        {change ? (
          <p className="flex items-center gap-1 text-sm font-semibold text-fluo">
            <Arrow aria-hidden="true" className="size-4" />
            {change.label}
            <span className="font-normal text-on-forest/75">{change.since}</span>
          </p>
        ) : null}
      </div>
      {share !== null ? (
        <div aria-hidden="true" className="flex h-2 gap-1">
          {Array.from({ length: SEGMENTS }, (_, i) => (
            <span key={i} className="flex-1 overflow-hidden rounded-full bg-on-forest/15">
              {i < filled ? (
                <span
                  className="pl-segment block h-full rounded-full bg-fluo"
                  style={{ animationDelay: `${150 + i * 45}ms` }}
                />
              ) : null}
            </span>
          ))}
        </div>
      ) : null}
      {children ? (
        <div className="text-sm leading-relaxed text-on-forest/80">{children}</div>
      ) : null}
    </section>
  );
}

type Strip = { label: string; value: string | number; href?: string; alert?: boolean };

/** Indicateurs secondaires sur une seule carte, séparés par un filet. */
export function StatStrip({ items }: { items: Strip[] }) {
  return (
    <div
      className={cn(
        "grid gap-px overflow-hidden rounded-(--radius-card) border border-line bg-line",
        items.length === 4
          ? "grid-cols-2 sm:grid-cols-4"
          : items.length === 2
            ? "grid-cols-2"
            : "grid-cols-3",
      )}
    >
      {items.map((item) => {
        const body = (
          <>
            <p
              className={cn(
                "font-display text-xl font-semibold tracking-[-0.02em] tabular-nums sm:text-2xl",
                item.alert && "text-danger",
              )}
            >
              {item.value}
            </p>
            <p className="text-xs leading-snug text-muted">{item.label}</p>
          </>
        );
        const cell = "flex flex-col-reverse justify-end gap-1 bg-surface px-4 py-3.5";
        return item.href ? (
          <Link
            key={item.label}
            href={item.href}
            className={cn(cell, "transition-colors hover:bg-bone active:bg-bone")}
          >
            {body}
          </Link>
        ) : (
          <div key={item.label} className={cell}>
            {body}
          </div>
        );
      })}
    </div>
  );
}
