"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import {
  addAuditIdea,
  addAuditPainPoint,
  addAuditStage,
  addAuditTool,
} from "@/app/actions/field-audits";
import { ScoreButtons } from "@/components/audits/autosave";
import { Field, FormFeedback, SubmitButton } from "@/components/ui/form-controls";
import { Input, Textarea } from "@/components/ui/input";
import { initialFormState, type FormState } from "@/lib/forms";

/** Vide le formulaire après un ajout réussi, pour enchaîner les saisies. */
function useResetOnSuccess(state: FormState) {
  const ref = useRef<HTMLFormElement>(null);
  const last = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (state.status === "success" && state.nonce !== last.current) {
      last.current = state.nonce;
      ref.current?.reset();
    }
  }, [state]);
  return ref;
}

export function AddToolForm({ auditId }: { auditId: string }) {
  const [state, action] = useActionState(addAuditTool, initialFormState);
  const ref = useResetOnSuccess(state);
  const errors = state.fieldErrors ?? {};
  return (
    <form ref={ref} action={action} className="flex flex-col gap-3">
      <input type="hidden" name="audit_id" value={auditId} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Outil" htmlFor="tool-name" error={errors.name}>
          <Input
            id="tool-name"
            name="name"
            required
            placeholder="Logiciel de gestion, Excel, CRM…"
          />
        </Field>
        <Field label="Utilisé par" htmlFor="tool-used-by" error={errors.used_by}>
          <Input id="tool-used-by" name="used_by" placeholder="Vendeurs, assistante…" />
        </Field>
      </div>
      <FormFeedback state={state} />
      <div>
        <SubmitButton variant="secondary" pendingLabel="Ajout…">
          Ajouter l&apos;outil
        </SubmitButton>
      </div>
    </form>
  );
}

const SCORES = [
  { name: "time_lost", label: "Temps perdu" },
  { name: "frequency", label: "Fréquence" },
  { name: "ease", label: "Facilité à résoudre" },
] as const;

export function AddPainPointForm({ auditId }: { auditId: string }) {
  const [state, action] = useActionState(addAuditPainPoint, initialFormState);
  const ref = useResetOnSuccess(state);
  const errors = state.fieldErrors ?? {};
  return (
    <form ref={ref} action={action} className="flex flex-col gap-4">
      <input type="hidden" name="audit_id" value={auditId} />
      <Field label="Irritant" htmlFor="pain-description" error={errors.description}>
        <Textarea
          id="pain-description"
          name="description"
          required
          rows={2}
          className="min-h-16"
          placeholder="Ex. les leads du site sont recopiés à la main dans le logiciel"
        />
      </Field>
      {/* Remonté après chaque ajout : les notes repartent à 3. */}
      <ScoreFields key={state.nonce ?? 0} />
      <p className="text-xs text-muted">
        1 = peu, 5 = beaucoup. Pour la facilité : 5 = facile à résoudre avec un outil.
      </p>
      <FormFeedback state={state} />
      <div>
        <SubmitButton variant="secondary" pendingLabel="Ajout…">
          Ajouter l&apos;irritant
        </SubmitButton>
      </div>
    </form>
  );
}

function ScoreFields() {
  const [scores, setScores] = useState({ time_lost: 3, frequency: 3, ease: 3 });
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {SCORES.map((s) => (
        <div key={s.name} role="radiogroup" aria-label={s.label} className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-forest-deep">{s.label}</span>
          <input type="hidden" name={s.name} value={scores[s.name]} />
          <ScoreButtons
            value={scores[s.name]}
            onSelect={(n) => setScores((prev) => ({ ...prev, [s.name]: n }))}
          />
        </div>
      ))}
    </div>
  );
}

export function AddIdeaForm({ auditId }: { auditId: string }) {
  const [state, action] = useActionState(addAuditIdea, initialFormState);
  const ref = useResetOnSuccess(state);
  const errors = state.fieldErrors ?? {};
  return (
    <form ref={ref} action={action} className="flex flex-col gap-3">
      <input type="hidden" name="audit_id" value={auditId} />
      <Field label="Nouvelle idée" htmlFor="idea-content" error={errors.content}>
        <Textarea
          id="idea-content"
          name="content"
          required
          rows={2}
          className="min-h-16"
          placeholder="Ex. relances préparées par l'IA à partir des devis non signés"
        />
      </Field>
      <FormFeedback state={state} />
      <div>
        <SubmitButton variant="secondary" pendingLabel="Ajout…">
          Noter l&apos;idée
        </SubmitButton>
      </div>
    </form>
  );
}

export function AddStageForm({ auditId }: { auditId: string }) {
  const [state, action] = useActionState(addAuditStage, initialFormState);
  const ref = useResetOnSuccess(state);
  const errors = state.fieldErrors ?? {};
  return (
    <form ref={ref} action={action} className="flex flex-col gap-3">
      <input type="hidden" name="audit_id" value={auditId} />
      <Field label="Nouvelle étape du parcours" htmlFor="stage-name" error={errors.name}>
        <Input
          id="stage-name"
          name="name"
          required
          maxLength={120}
          placeholder="Ex. demande de devis, documents reçus, commande signée"
        />
      </Field>
      <FormFeedback state={state} />
      <div>
        <SubmitButton variant="secondary" pendingLabel="Ajout…">
          + Ajouter l&apos;étape
        </SubmitButton>
      </div>
    </form>
  );
}
