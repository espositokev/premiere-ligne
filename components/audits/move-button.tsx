import { ArrowDown, ArrowUp } from "lucide-react";

import { moveAuditOrder } from "@/app/actions/field-audits";
import { Button } from "@/components/ui/button";

/** Monter ou descendre une étape (observation en direct ou étape du parcours). */
export function MoveButton({
  id,
  direction,
  table = "field_audit_steps",
}: {
  id: string;
  direction: "up" | "down";
  table?: "field_audit_steps" | "field_audit_stages";
}) {
  return (
    <form action={moveAuditOrder}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="direction" value={direction} />
      <input type="hidden" name="table" value={table} />
      <Button type="submit" variant="ghost" size="sm">
        {direction === "up" ? <ArrowUp aria-hidden="true" /> : <ArrowDown aria-hidden="true" />}
        {direction === "up" ? "Monter" : "Descendre"}
      </Button>
    </form>
  );
}
