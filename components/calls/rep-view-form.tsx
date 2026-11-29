"use client";

import { useActionState } from "react";

import { saveRepView } from "@/app/actions/call-analyses";
import { Field, FormFeedback, Select, SubmitButton } from "@/components/ui/form-controls";
import { Input, Textarea } from "@/components/ui/input";
import { ScoreBadge } from "@/components/ui/score-badge";
import type { ProposedScore } from "@/lib/data/call-analyses";
import { initialFormState } from "@/lib/forms";

const LEVELS = [0, 1, 2, 3, 4] as const;

/**
 * Le regard du commercial avant le débrief : face à chaque note de l'IA, sa propre note et un mot,
 * puis ce qu'il retient de l'appel. Le manager voit tout côte à côte au moment de décider.
 */
export function RepViewForm({
  analysisId,
  scores,
  comment,
}: {
  analysisId: string;
  scores: ProposedScore[];
  comment: string | null;
}) {
  const [state, action] = useActionState(saveRepView, initialFormState);

  return (
    <form action={action} className="flex flex-col gap-5">
      <input type="hidden" name="analysis_id" value={analysisId} />
      {scores.length ? (
        <ul className="divide-y divide-line">
          {scores.map((score) => (
            <li key={score.skillId} className="flex flex-col gap-3 py-4 first:pt-0">
              <input type="hidden" name="skill_id" value={score.skillId} />
              <div>
                <p className="text-xs text-muted">{score.competencyName}</p>
                <p className="font-semibold">{score.skillName}</p>
                <p className="mt-2 flex items-start gap-2 text-sm text-muted">
                  <ScoreBadge score={score.proposedScore} size="sm" className="shrink-0" />
                  <span>
                    <span className="font-semibold text-forest-deep">IA : </span>
                    {score.justification ?? "sans commentaire"}
                  </span>
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-[6rem_1fr]">
                <Field label="Ta note" htmlFor={`score_${score.skillId}`}>
                  <Select
                    id={`score_${score.skillId}`}
                    name={`score_${score.skillId}`}
                    defaultValue={score.repScore === null ? "" : String(score.repScore)}
                  >
                    <option value="">—</option>
                    {LEVELS.map((level) => (
                      <option key={level} value={level}>
                        {level}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Pourquoi" htmlFor={`comment_${score.skillId}`}>
                  <Input
                    id={`comment_${score.skillId}`}
                    name={`comment_${score.skillId}`}
                    defaultValue={score.repComment ?? ""}
                    maxLength={500}
                    placeholder="Facultatif"
                    aria-invalid={Boolean(state.fieldErrors?.[`comment_${score.skillId}`])}
                  />
                </Field>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      <Field
        label="Ce que tu retiens de cet appel"
        htmlFor="rep-comment"
        hint="Ce qui a marché, là où tu as bloqué, ce que tu veux travailler"
        error={state.fieldErrors?.comment}
      >
        <Textarea
          id="rep-comment"
          name="comment"
          rows={4}
          maxLength={2000}
          defaultValue={comment ?? ""}
        />
      </Field>
      <FormFeedback state={state} />
      <SubmitButton className="self-start">Enregistrer mon regard</SubmitButton>
    </form>
  );
}
