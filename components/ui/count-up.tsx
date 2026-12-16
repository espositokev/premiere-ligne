"use client";

import { useEffect, useMemo, useState } from "react";

import { useReducedMotion } from "@/lib/hooks/motion";
import { formatDisplayNumber, parseDisplayNumber } from "@/lib/domain/count-up";

/**
 * Un chiffre qui défile de 0 à sa valeur à l'ouverture (600 ms) ; sans animation, il s'affiche
 * directement.
 */
export function CountUp({ value, duration = 600 }: { value: string; duration?: number }) {
  const parsed = useMemo(() => parseDisplayNumber(value), [value]);
  const reduced = useReducedMotion();
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (!parsed || reduced) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setProgress(t);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [parsed, reduced, duration]);

  if (!parsed) return <>{value}</>;
  return <>{reduced || progress >= 1 ? value : formatDisplayNumber(parsed, progress)}</>;
}
