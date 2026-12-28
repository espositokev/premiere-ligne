import { Field } from "@/components/ui/form-controls";
import { Input } from "@/components/ui/input";

import { ChoiceInput } from "./choice-input";

const FIELDS = [
  { name: "name", label: "Entreprise ou nom", required: true, max: 160 },
  { name: "sector", label: "Domaine d'activité", max: 120 },
  { name: "contact_name", label: "Personne à contacter", max: 120 },
  { name: "phone", label: "Téléphone", type: "tel", max: 30 },
  { name: "email", label: "Email", type: "email", max: 254 },
  { name: "city", label: "Ville", max: 120 },
  { name: "contact_role", label: "Sa fonction", max: 120, more: true },
  { name: "address", label: "Adresse", max: 300 },
  { name: "headcount", label: "Effectif", max: 60, more: true },
] as const;

export type CompanyValues = Partial<Record<(typeof FIELDS)[number]["name"], string | null>>;

/** Coordonnées d'une entreprise ; `short` ne montre que l'essentiel pour ajouter vite. */
export function CompanyFields({
  prefix,
  values = {},
  errors,
  short = false,
  sectors = [],
}: {
  prefix: string;
  values?: CompanyValues;
  errors: Record<string, string>;
  short?: boolean;
  /** Domaines déjà utilisés, proposés pendant la saisie. */
  sectors?: string[];
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {FIELDS.filter((f) => !(short && "more" in f)).map((f) => (
        <Field
          key={f.name}
          label={f.label}
          htmlFor={`${prefix}-${f.name}`}
          error={errors[f.name]}
          className={f.name === "name" ? "sm:col-span-2" : undefined}
        >
          {f.name === "sector" ? (
            <ChoiceInput
              id={`${prefix}-sector`}
              name="sector"
              maxLength={f.max}
              choices={sectors}
              defaultValue={values.sector ?? ""}
            />
          ) : (
            <Input
              id={`${prefix}-${f.name}`}
              name={f.name}
              type={"type" in f ? f.type : "text"}
              maxLength={f.max}
              required={"required" in f}
              defaultValue={values[f.name] ?? ""}
              autoComplete="off"
            />
          )}
        </Field>
      ))}
    </div>
  );
}
