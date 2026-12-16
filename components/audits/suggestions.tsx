import { Inbox } from "lucide-react";

import { handleSuggestion } from "@/app/actions/field-audits";
import { ToggleForm } from "@/components/org/toggle-form";
import { Card, CardTitle } from "@/components/ui/card";
import { toSuggestionFlows, type FieldAuditDetail } from "@/lib/data/field-audits";
import { buildSuggestions, leverLabel } from "@/lib/domain/field-audit";

/**
 * Ce que les flux ont fait remonter (étiquettes, blocages, temps perdu) : à ajouter aux
 * irritants ou aux idées d'un toucher, ou à écarter.
 */
export function Suggestions({ detail }: { detail: FieldAuditDetail }) {
  const { painPoints, ideas } = buildSuggestions(
    toSuggestionFlows(detail),
    new Set(detail.handledRefs),
  );
  const total = painPoints.length + ideas.length;
  if (total === 0) return null;

  const items = [
    ...painPoints.map((p) => ({
      ref: p.ref,
      type: "pain" as const,
      text: p.description,
      lever: p.lever ?? "",
      label: p.lever ? `Irritant · ${leverLabel(p.lever)}` : "Irritant",
      flowName: p.flowName,
    })),
    ...ideas.map((i) => ({
      ref: i.ref,
      type: "idea" as const,
      text: i.content,
      lever: "",
      label: "Idée",
      flowName: i.flowName,
    })),
  ];

  return (
    <Card className="flex flex-col gap-3 border-2 border-forest">
      <div className="flex items-center gap-2">
        <Inbox aria-hidden="true" className="size-5 text-forest" />
        <CardTitle>À trier ({total})</CardTitle>
      </div>
      <p className="text-sm text-muted">
        Repéré dans vos flux. Ajoutez ce qui compte, écartez le reste : rien n&apos;est reproposé.
      </p>
      <ul className="flex flex-col divide-y divide-line">
        {items.map((item) => (
          <li key={item.ref} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
            <p className="text-xs font-semibold text-forest-light">
              {item.label} <span className="font-normal text-muted">· {item.flowName}</span>
            </p>
            <p className="font-medium">{item.text}</p>
            <div className="flex flex-wrap gap-2">
              <ToggleForm
                action={handleSuggestion}
                fields={{
                  audit_id: detail.id,
                  ref: item.ref,
                  type: item.type,
                  text: item.text,
                  lever: item.lever,
                  decision: "add",
                }}
                label={item.type === "pain" ? "Ajouter aux irritants" : "Ajouter aux idées"}
                variant="primary"
              />
              <ToggleForm
                action={handleSuggestion}
                fields={{
                  audit_id: detail.id,
                  ref: item.ref,
                  type: item.type,
                  text: item.text,
                  lever: item.lever,
                  decision: "dismiss",
                }}
                label="Écarter"
                variant="ghost"
              />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
