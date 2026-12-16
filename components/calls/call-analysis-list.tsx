import { ChevronRight, Mic } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import type { CallAnalysisSummary } from "@/lib/data/call-analyses";
import { CALL_STATUS_LABELS, type CallAnalysisStatus } from "@/lib/domain/call-analysis";

const TONES: Record<CallAnalysisStatus, "muted" | "warning" | "success" | "danger" | "neutral"> = {
  envoi: "muted",
  en_cours: "neutral",
  a_valider: "warning",
  validee: "success",
  echec: "danger",
};

function formatDay(date: string) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("fr-FR", {
    weekday: "short",
    day: "numeric",
    month: "long",
  });
}

export function CallAnalysisList({
  analyses,
  hrefFor,
}: {
  analyses: CallAnalysisSummary[];
  hrefFor: (a: CallAnalysisSummary) => string;
}) {
  return (
    <ul className="pl-stagger divide-y divide-line rounded-(--radius-card) border border-line bg-surface">
      {analyses.map((a) => (
        <li key={a.id}>
          <Link href={hrefFor(a)} className="flex items-center gap-3 p-4 hover:bg-bone/60">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand/8">
              <Mic aria-hidden="true" className="size-4 text-link" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{a.title ?? "Appel"}</span>
              <span className="block text-sm text-muted">{formatDay(a.callDate)}</span>
            </span>
            <Badge tone={TONES[a.status]}>{CALL_STATUS_LABELS[a.status]}</Badge>
            <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
