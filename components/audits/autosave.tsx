"use client";

import { Check, CloudOff, LoaderCircle } from "lucide-react";
import { useId, useRef, useState, useTransition, type ReactNode } from "react";

import { saveAuditField } from "@/app/actions/field-audits";
import { Select } from "@/components/ui/form-controls";
import { Input, Label, Textarea } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type SaveState = "idle" | "saving" | "saved" | "error";

type Target = { table: string; id: string; field: string };

/** Enregistre une valeur et garde l'état (en cours, enregistré, erreur) à afficher. */
function useAutosave(target: Target, initial: string) {
  const [state, setState] = useState<SaveState>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const lastSaved = useRef(initial);

  function save(value: string) {
    if (value === lastSaved.current) return;
    setState("saving");
    startTransition(async () => {
      const result = await saveAuditField({ ...target, value });
      if (result.ok) {
        lastSaved.current = value;
        setState("saved");
        setMessage(null);
      } else {
        setState("error");
        setMessage(result.message);
      }
    });
  }
  return { state, message, save };
}

function SaveIndicator({
  state,
  message,
  id,
}: {
  state: SaveState;
  message: string | null;
  id: string;
}) {
  return (
    <span id={id} aria-live="polite" className="flex min-h-5 items-center gap-1 text-xs">
      {state === "saving" ? (
        <span className="flex items-center gap-1 text-muted">
          <LoaderCircle
            aria-hidden="true"
            className="size-3.5 animate-spin motion-reduce:animate-none"
          />
          Enregistrement…
        </span>
      ) : null}
      {state === "saved" ? (
        <span className="flex items-center gap-1 text-muted">
          <Check aria-hidden="true" className="size-3.5" />
          Enregistré
        </span>
      ) : null}
      {state === "error" ? (
        <span className="flex items-center gap-1 font-semibold text-danger">
          <CloudOff aria-hidden="true" className="size-3.5" />
          {message ?? "Pas enregistré"}
        </span>
      ) : null}
    </span>
  );
}

/**
 * Champ qui s'enregistre tout seul quand on le quitte : rien ne se perd pendant l'audit,
 * même si on passe d'un écran à l'autre. Le micro du clavier du téléphone permet de dicter.
 */
export function AutosaveField({
  table,
  id,
  field,
  label,
  defaultValue,
  multiline = false,
  type = "text",
  placeholder,
  hint,
  className,
  inputMode,
  suffix,
}: Target & {
  label: string;
  defaultValue: string | null;
  multiline?: boolean;
  inputMode?: "decimal" | "numeric";
  suffix?: string;
  type?: "text" | "date";
  placeholder?: string;
  hint?: ReactNode;
  className?: string;
}) {
  const inputId = useId();
  const statusId = useId();
  const initial = defaultValue ?? "";
  const { state, message, save } = useAutosave({ table, id, field }, initial);
  const common = {
    id: inputId,
    name: field,
    defaultValue: initial,
    placeholder,
    "aria-describedby": statusId,
    "aria-invalid": state === "error" ? true : undefined,
    onBlur: (event: { currentTarget: { value: string } }) => save(event.currentTarget.value),
  };

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <Label htmlFor={inputId}>{label}</Label>
        <SaveIndicator state={state} message={message} id={statusId} />
      </div>
      {multiline ? (
        <Textarea {...common} rows={3} className="min-h-20" />
      ) : (
        <div className="flex items-center gap-2">
          <Input
            {...common}
            type={type}
            inputMode={inputMode}
            onChange={type === "date" ? (event) => save(event.currentTarget.value) : undefined}
          />
          {suffix ? <span className="shrink-0 text-sm text-muted">{suffix}</span> : null}
        </div>
      )}
      {hint ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

/** Liste déroulante enregistrée dès qu'on change de choix. */
export function AutosaveSelect({
  table,
  id,
  field,
  label,
  defaultValue,
  options,
}: Target & { label: string; defaultValue: string; options: { value: string; label: string }[] }) {
  const selectId = useId();
  const statusId = useId();
  const { state, message, save } = useAutosave({ table, id, field }, defaultValue);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <Label htmlFor={selectId}>{label}</Label>
        <SaveIndicator state={state} message={message} id={statusId} />
      </div>
      <Select
        id={selectId}
        defaultValue={defaultValue}
        aria-describedby={statusId}
        onChange={(event) => save(event.currentTarget.value)}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </div>
  );
}

/** Note de 1 à 5 en cinq gros boutons, enregistrée au toucher. */
export function ScorePicker({
  table,
  id,
  field,
  label,
  defaultValue,
  onChange,
}: Target & { label: string; defaultValue: number; onChange?: (value: number) => void }) {
  const groupId = useId();
  const statusId = useId();
  const [value, setValue] = useState(defaultValue);
  const { state, message, save } = useAutosave({ table, id, field }, String(defaultValue));
  return (
    <div
      role="radiogroup"
      aria-labelledby={groupId}
      aria-describedby={statusId}
      className="flex flex-col gap-1.5"
    >
      <div className="flex items-baseline justify-between gap-3">
        <span id={groupId} className="text-sm font-semibold text-forest-deep">
          {label}
        </span>
        <SaveIndicator state={state} message={message} id={statusId} />
      </div>
      <ScoreButtons
        value={value}
        onSelect={(n) => {
          setValue(n);
          onChange?.(n);
          save(String(n));
        }}
      />
    </div>
  );
}

/** Les cinq boutons d'une note, utilisés aussi dans le formulaire d'ajout. */
export function ScoreButtons({
  value,
  onSelect,
}: {
  value: number;
  onSelect: (n: number) => void;
}) {
  return (
    <div className="grid grid-cols-5 gap-1.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          onClick={() => onSelect(n)}
          className={cn(
            "min-h-11 rounded-(--radius-control) border text-base font-semibold tabular-nums transition-colors duration-100 active:scale-[0.97] motion-reduce:active:scale-100",
            value === n
              ? "border-forest bg-forest text-bone"
              : "border-line bg-surface text-forest-deep hover:border-forest",
          )}
        >
          {n}
        </button>
      ))}
    </div>
  );
}
