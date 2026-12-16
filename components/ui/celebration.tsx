"use client";

import { useCallback, useState } from "react";

const DURATION = 1100;

/**
 * Petit moment de réussite : la balle fluo du logo tombe, rebondit et se pose, avec le message.
 * Si « réduire les animations » est activé, rien ne s'affiche et l'attente est nulle.
 */
export function useCelebration() {
  const [message, setMessage] = useState<string | null>(null);

  const celebrate = useCallback((text: string) => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return Promise.resolve();
    setMessage(text);
    return new Promise<void>((resolve) => setTimeout(resolve, DURATION));
  }, []);

  const node = message ? (
    <div
      role="status"
      aria-live="polite"
      className="pl-celebrate fixed inset-0 z-50 flex items-center justify-center bg-bone/80 backdrop-blur-sm"
    >
      <div className="flex flex-col items-center gap-5">
        <svg viewBox="0 0 120 120" className="size-28" aria-hidden="true">
          <rect
            className="pl-celebrate-p1"
            x="14"
            y="60"
            width="16"
            height="38"
            rx="8"
            fill="var(--color-forest)"
            opacity="0.35"
          />
          <rect
            className="pl-celebrate-p2"
            x="38"
            y="44"
            width="16"
            height="54"
            rx="8"
            fill="var(--color-forest)"
            opacity="0.6"
          />
          <rect
            className="pl-celebrate-p3"
            x="62"
            y="26"
            width="16"
            height="72"
            rx="8"
            fill="var(--color-forest)"
          />
          <line
            x1="8"
            y1="104"
            x2="112"
            y2="104"
            stroke="var(--color-forest)"
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.25"
          />
          <ellipse
            className="pl-celebrate-ball"
            cx="96"
            cy="94"
            rx="10"
            ry="8"
            fill="var(--color-fluo)"
            stroke="var(--color-forest)"
            strokeWidth="3"
          />
        </svg>
        <p className="font-display text-xl font-bold text-forest-deep">{message}</p>
      </div>
    </div>
  ) : null;

  return { node, celebrate };
}
