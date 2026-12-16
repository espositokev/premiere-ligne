"use client";

import { TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";

import { masteryChange } from "@/lib/domain/evaluation";

/**
 * Bonne nouvelle à l'ouverture : si la maîtrise a monté depuis la dernière visite sur cet appareil,
 * on le dit une fois (« +6 pts depuis ta dernière visite »). Rien en cas de baisse ou de statu quo.
 */
export function SinceLastVisit({ storageKey, mastery }: { storageKey: string; mastery: number }) {
  const [gain, setGain] = useState<string | null>(null);

  useEffect(() => {
    let previous: number | null = null;
    try {
      const stored = window.localStorage.getItem(storageKey);
      previous = stored === null ? null : Number(stored);
      window.localStorage.setItem(storageKey, String(mastery));
    } catch {
      return;
    }
    const change = masteryChange(mastery, Number.isFinite(previous) ? previous : null);
    if (!change || change.points <= 0) return;
    const frame = requestAnimationFrame(() => setGain(change.label));
    return () => cancelAnimationFrame(frame);
  }, [storageKey, mastery]);

  if (!gain) return null;
  return (
    <p
      role="status"
      className="pl-pop flex items-center gap-2 self-start rounded-full bg-fluo px-4 py-2 text-sm font-semibold text-forest-deep"
    >
      <TrendingUp aria-hidden="true" className="size-4" />
      {gain} depuis ta dernière visite
    </p>
  );
}
