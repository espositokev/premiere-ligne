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

/**
 * Une ligne du débrief : l'avis de l'IA, le regard du commercial, et la décision du manager
 * (retenir une note, en la corrigeant au besoin, ou l'écarter). Sans `canDecide`, lecture seule.
 */
export function ScoreDecision({
  analysisId,
  score,
  repFirstName,
  canDecide,
}: {
  analysisId: string;
  score: ProposedScore;
  repFirstName: string;
  canDecide: boolean;
}) {
  const [state, action, pending] = useActionState(decideProposedScore, initialFormState);
  const [value, setValue] = useState(
    String(score.finalScore ?? score.repScore ?? score.proposedScore),
  );
  const decided = score.decision !== "proposee";
  const gap = score.repScore !== null && Math.abs(score.repScore - score.proposedScore) >= 2;

  return (
    <li
      className={cn(
        "flex flex-col gap-3 py-4 first:pt-0",
        score.decision === "ecartee" && "opacity-60",
      )}
    >
      <div>
        <p className="text-xs text-muted">{score.competencyName}</p>
        <p className="font-semibold">
          {score.skillName}
          {gap ? (
            <span className="ml-2 text-xs font-normal text-muted">
              · regards éloignés, à discuter
            </span>
          ) : null}
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <div className="flex items-start gap-2 text-sm">
          <ScoreBadge score={score.proposedScore} size="sm" className="shrink-0" />
          <p className="text-muted">
            <span className="block font-semibold text-forest-deep">IA</span>
            {score.justification ?? "Sans commentaire"}
          </p>
        </div>
        <div className="flex items-start gap-2 text-sm">
          {score.repScore !== null ? (
            <ScoreBadge score={score.repScore} size="sm" className="shrink-0" />
          ) : (
            <span className="inline-flex size-6 shrink-0 items-center justify-center text-muted">
              –
            </span>
          )}
          <p className="text-muted">
            <span className="block font-semibold text-forest-deep">{repFirstName}</span>
            {score.repComment ??
              (score.repScore === null ? "Pas encore de regard" : "Sans commentaire")}
          </p>
        </div>
        <div className="flex items-start gap-2 text-sm">
          {canDecide ? (
            <form action={action} className="flex w-full flex-col gap-2">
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
                  className="w-18"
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
              {decided ? (
                <p className="text-xs text-muted">
                  {score.decision === "acceptee" ? `Retenue : ${score.finalScore}` : "Écartée"}
                </p>
              ) : null}
            </form>
          ) : (
            <>
              {score.decision === "acceptee" ? (
                <ScoreBadge score={score.finalScore} size="sm" className="shrink-0" />
              ) : (
                <span className="inline-flex size-6 shrink-0 items-center justify-center text-muted">
                  –
                </span>
              )}
              <p className="text-muted">
                <span className="block font-semibold text-forest-deep">Décision</span>
                {score.decision === "acceptee"
                  ? "Retenue"
                  : score.decision === "ecartee"
                    ? "Écartée"
                    : "Au débrief"}
              </p>
            </>
          )}
        </div>
      </div>
    </li>
  );
}
