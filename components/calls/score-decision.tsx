"use client";

import { useActionState, useState } from "react";

import { decideProposedScore } from "@/app/actions/call-analyses";
import { Button } from "@/components/ui/button";
import { FormFeedback, Select } from "@/components/ui/form-controls";
import { ScoreBadge } from "@/components/ui/score-badge";
import type { ProposedScore } from "@/lib/data/call-analyses";
import { initialFormState } from "@/lib/forms";
import { cn } from "@/lib/utils";

const LEVELS = [0, 1, 2, 3, 4] as const;

/** Une note proposée par l'IA : le manager la retient (en la corrigeant au besoin) ou l'écarte. */
export function ScoreDecision({ analysisId, score }: { analysisId: string; score: ProposedScore }) {
  const [state, action, pending] = useActionState(decideProposedScore, initialFormState);
  const [value, setValue] = useState(String(score.finalScore ?? score.proposedScore));
  const decided = score.decision !== "proposee";

  return (
    <li
      className={cn(
        "flex flex-col gap-3 py-4 first:pt-0 sm:flex-row sm:items-start sm:justify-between",
        score.decision === "ecartee" && "opacity-60",
      )}
    >
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted">{score.competencyName}</p>
        <p className="font-semibold">{score.skillName}</p>
        {score.justification ? (
          <p className="mt-1 text-sm text-muted">{score.justification}</p>
        ) : null}
        <p className="mt-2 flex items-center gap-2 text-sm">
          <span className="text-muted">Proposition IA</span>
          <ScoreBadge score={score.proposedScore} size="sm" />
          {score.decision === "acceptee" ? (
            <>
              <span className="text-muted">· retenue</span>
              <ScoreBadge score={score.finalScore} size="sm" />
            </>
          ) : null}
          {score.decision === "ecartee" ? <span className="text-muted">· écartée</span> : null}
        </p>
      </div>
      <form action={action} className="flex flex-col gap-2 sm:items-end">
        <input type="hidden" name="analysis_id" value={analysisId} />
        <input type="hidden" name="skill_id" value={score.skillId} />
        <div className="flex items-center gap-2">
          <label htmlFor={`score-${score.skillId}`} className="sr-only">
            Note retenue pour {score.skillName}
          </label>
          <Select
            id={`score-${score.skillId}`}
            name="score"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="w-20"
          >
            {LEVELS.map((level) => (
              <option key={level} value={level}>
                {level}
              </option>
            ))}
          </Select>
          <Button type="submit" name="decision" value="acceptee" size="sm" disabled={pending}>
            {decided && score.decision === "acceptee" ? "Mettre à jour" : "Retenir"}
          </Button>
          <Button
            type="submit"
            name="decision"
            value="ecartee"
            size="sm"
            variant="ghost"
            disabled={pending}
          >
            Écarter
          </Button>
        </div>
        {state.status === "error" ? <FormFeedback state={state} /> : null}
      </form>
    </li>
  );
}
