"use client";

import { useState, type ReactNode } from "react";

import { setNextAction, updateCompany, updateDetails } from "@/app/actions/crm";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/form-controls";
import { Input } from "@/components/ui/input";
import { PORTFOLIOS, safeUrl, type PortfolioKey } from "@/lib/domain/crm";

import { ActionForm } from "./action-form";
import { CompanyFields, type CompanyValues } from "./company-fields";

/** Bloc d'informations : lecture d'abord, « Modifier » ouvre les champs au même endroit. */
function Panel({
  title,
  view,
  children,
}: {
  title: string;
  view: ReactNode;
  children: (close: () => void) => ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(!editing)}>
          {editing ? "Fermer" : "Modifier"}
          <span className="sr-only"> : {title}</span>
        </Button>
      </div>
      <div className="rounded-(--radius-card) border border-line bg-surface p-4">
        {editing ? children(() => setEditing(false)) : view}
      </div>
    </section>
  );
}

function Rows({ rows, empty }: { rows: [string, ReactNode][]; empty: string }) {
  if (!rows.length) return <p className="text-muted">{empty}</p>;
  return (
    <dl className="flex flex-col gap-2.5">
      {rows.map(([label, value]) => (
        <div
          key={label}
          className={
            typeof value === "string" && value.length > 50
              ? undefined
              : "flex justify-between gap-4"
          }
        >
          <dt className="shrink-0 text-muted">{label}</dt>
          <dd
            className={
              typeof value === "string" && value.length > 50
                ? "break-words"
                : "min-w-0 text-right font-medium [overflow-wrap:anywhere]"
            }
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const link = "text-link underline-offset-2 hover:underline";

export function CompanyPanel({
  dealId,
  values,
  sectors,
}: {
  dealId: string;
  values: CompanyValues;
  sectors: string[];
}) {
  const rows: [string, ReactNode][] = [];
  const add = (label: string, value: ReactNode) => {
    if (value) rows.push([label, value]);
  };
  add("Contact", [values.contact_name, values.contact_role].filter(Boolean).join(", "));
  add("Téléphone", values.phone);
  add(
    "Email",
    values.email ? (
      <a href={`mailto:${values.email}`} className={link}>
        {values.email}
      </a>
    ) : null,
  );
  add("Adresse", [values.address, values.city].filter(Boolean).join(", "));
  add("Activité", values.sector);
  add("Effectif", values.headcount);
  return (
    <Panel
      title="Coordonnées"
      view={<Rows rows={rows} empty="Aucune coordonnée pour l'instant." />}
    >
      {(close) => (
        <ActionForm
          action={updateCompany}
          hidden={{ deal_id: dealId }}
          submitLabel="Enregistrer"
          onDone={close}
        >
          {(errors) => (
            <CompanyFields prefix="company" values={values} errors={errors} sectors={sectors} />
          )}
        </ActionForm>
      )}
    </Panel>
  );
}

export function DetailsPanel({
  dealId,
  portfolio,
  details,
}: {
  dealId: string;
  portfolio: PortfolioKey;
  details: Record<string, string>;
}) {
  const { fields, detailsTitle } = PORTFOLIOS[portfolio];
  const rows = fields.flatMap((f): [string, ReactNode][] => {
    const value = details[f.key];
    if (!value) return [];
    const href = f.kind === "url" || /^https?:/i.test(value) ? safeUrl(value) : null;
    return [
      [
        f.label,
        href ? (
          <a href={href} target="_blank" rel="noopener noreferrer" className={link}>
            {value.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "")}
          </a>
        ) : (
          value
        ),
      ],
    ];
  });
  return (
    <Panel title={detailsTitle} view={<Rows rows={rows} empty="Rien de noté pour l'instant." />}>
      {(close) => (
        <ActionForm
          action={updateDetails}
          hidden={{ deal_id: dealId }}
          submitLabel="Enregistrer"
          onDone={close}
        >
          {(errors) =>
            fields.map((f) => (
              <Field
                key={f.key}
                label={f.label}
                htmlFor={`detail-${f.key}`}
                hint={f.hint}
                error={errors[f.key]}
              >
                <Input
                  id={`detail-${f.key}`}
                  name={f.key}
                  maxLength={300}
                  inputMode={f.kind === "number" ? "decimal" : f.kind === "url" ? "url" : undefined}
                  defaultValue={details[f.key] ?? ""}
                  autoComplete="off"
                />
              </Field>
            ))
          }
        </ActionForm>
      )}
    </Panel>
  );
}

export function NextActionPanel({
  dealId,
  label,
  on,
  at,
  today,
  view,
}: {
  dealId: string;
  label: string | null;
  on: string | null;
  at: string | null;
  today: string;
  view: ReactNode;
}) {
  return (
    <Panel title="Prochaine action" view={view}>
      {(close) => (
        <ActionForm
          action={setNextAction}
          hidden={{ deal_id: dealId }}
          submitLabel="Enregistrer"
          onDone={close}
        >
          {(errors) => (
            <>
              <Field label="Quoi" htmlFor="next-label" error={errors.label}>
                <Input
                  id="next-label"
                  name="label"
                  maxLength={160}
                  required
                  defaultValue={label ?? ""}
                />
              </Field>
              <div className="grid grid-cols-[1fr_8rem] gap-3">
                <Field label="Quel jour" htmlFor="next-on" error={errors.on}>
                  <Input id="next-on" name="on" type="date" required defaultValue={on ?? today} />
                </Field>
                <Field label="Heure" htmlFor="next-at" error={errors.at}>
                  <Input id="next-at" name="at" type="time" defaultValue={at?.slice(0, 5) ?? ""} />
                </Field>
              </div>
            </>
          )}
        </ActionForm>
      )}
    </Panel>
  );
}
