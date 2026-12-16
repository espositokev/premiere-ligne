"use client";

import { useRef, useState } from "react";

import { crossesMastery } from "@/lib/domain/evaluation";
import { levelTone, SCORE_VALUES, type LevelTone } from "@/lib/domain/levels";
import { haptic } from "@/lib/hooks/motion";
import { fr } from "@/lib/i18n/fr";
import { cn } from "@/lib/utils";

const selectedTone: Record<LevelTone, string> = {
  low: "border-level-low bg-level-low text-white",
  mid: "border-level-mid bg-level-mid text-forest-deep",
  good: "border-level-good bg-level-good text-white",
  expert: "border-level-expert bg-level-expert text-white",
  none: "",
};

/**
 * Notes 0 à 4 en gros boutons (§4.5 : pas de liste déroulante), faciles au pouce.
 * Toucher la note déjà choisie l'efface (la sous-compétence redevient « non évaluée »).
 */
export function ScoreButtons({
  value,
  onChange,
  labelledBy,
  className,
  previous,
}: {
  value: number | null;
  onChange: (value: number | null) => void;
  labelledBy: string;
  className?: string;
  /** Note de l'évaluation précédente : passer de moins de 3 à 3 ou 4 se fête. */
  previous?: number;
}) {
  const [crossed, setCrossed] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const choose = (score: number, selected: boolean) => {
    const next = selected ? null : score;
    haptic(crossesMastery(previous, next) ? 18 : 8);
    if (crossesMastery(previous, next)) {
      setCrossed((n) => n + 1);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCrossed(0), 2200);
    } else {
      setCrossed(0);
    }
    onChange(next);
  };

  return (
    <div className={cn("relative", className)}>
      <div role="radiogroup" aria-labelledby={labelledBy} className="grid grid-cols-5 gap-2">
        {SCORE_VALUES.map((score) => {
          const selected = value === score;
          return (
            <button
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`${score} : ${fr.levels[score]}`}
              title={fr.levels[score]}
              key={selected && crossed ? `${score}-${crossed}` : score}
              onClick={() => choose(score, selected)}
              className={cn(
                "min-h-12 rounded-(--radius-control) border-2 font-display text-lg font-semibold tabular-nums transition-[background-color,border-color,color,transform] duration-200 ease-out select-none focus-visible:ring-3 focus-visible:ring-brand/25 focus-visible:outline-none active:scale-[0.94] active:duration-75 motion-reduce:transition-none motion-reduce:active:scale-100",
                selected && crossed > 0 && "pl-level-pulse",
                selected
                  ? selectedTone[levelTone(score)]
                  : "border-line bg-surface text-ink hover:border-brand",
              )}
            >
              {score}
            </button>
          );
        })}
      </div>
      {crossed > 0 ? (
        <p
          key={crossed}
          role="status"
          className="pl-pop pointer-events-none absolute -top-8 right-0 rounded-full bg-forest px-3 py-1 text-xs font-semibold text-fluo shadow-(--pl-shadow)"
        >
          Niveau {value} atteint
        </p>
      ) : null}
    </div>
  );
}
