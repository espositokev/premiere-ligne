"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, type ReactNode } from "react";

import { haptic } from "@/lib/hooks/motion";

/** Au-delà de ce seuil (part de la largeur), lâcher la ligne ouvre l'action. */
const COMMIT = 0.35;

/** Plus on tire au-delà du seuil, moins la ligne suit le doigt (résistance progressive). */
function rubberband(distance: number, limit: number) {
  if (distance <= limit) return distance;
  const over = distance - limit;
  return limit + (over * limit * 0.55) / (limit + 0.55 * over);
}

/**
 * Ligne du « À faire » : un appui l'ouvre ; sur téléphone, on peut aussi la faire glisser vers
 * la gauche pour lancer l'action (Rédiger, Planifier, Répondre). Lâchée trop tôt, elle revient.
 */
export function SwipeRow({
  href,
  action,
  className,
  children,
}: {
  href: string;
  action: string;
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const row = useRef<HTMLAnchorElement>(null);
  const reveal = useRef<HTMLSpanElement>(null);
  const drag = useRef<{ x: number; y: number; dx: number; axis: "x" | "y" | null; armed: boolean }>(
    null,
  );
  const swiped = useRef(false);

  const place = (dx: number, animate: boolean) => {
    const el = row.current;
    const back = reveal.current;
    if (!el || !back) return;
    el.style.transition = animate ? "transform 320ms cubic-bezier(0.22, 1, 0.36, 1)" : "none";
    el.style.transform = dx ? `translateX(${-dx}px)` : "";
    back.style.opacity = String(Math.min(1, dx / 40));
  };

  return (
    <div className="relative overflow-hidden">
      <span
        ref={reveal}
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-end gap-2 bg-fluo px-5 font-semibold text-forest-deep opacity-0"
      >
        {action}
        <ArrowRight className="size-4" />
      </span>
      <Link
        ref={row}
        href={href}
        className={className}
        style={{ touchAction: "pan-y" }}
        onClick={(e) => {
          if (swiped.current) {
            e.preventDefault();
            swiped.current = false;
          }
        }}
        onPointerDown={(e) => {
          if (e.pointerType !== "touch") return;
          drag.current = { x: e.clientX, y: e.clientY, dx: 0, axis: null, armed: false };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          const el = row.current;
          if (!d || !el) return;
          const dx = d.x - e.clientX;
          const dy = e.clientY - d.y;
          if (!d.axis) {
            if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
            d.axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
            if (d.axis === "x") el.setPointerCapture(e.pointerId);
          }
          if (d.axis !== "x") return;
          const limit = el.offsetWidth * COMMIT;
          d.dx = rubberband(Math.max(0, dx), limit);
          const armed = Math.max(0, dx) >= limit;
          if (armed !== d.armed) {
            d.armed = armed;
            if (armed) haptic(10);
          }
          place(d.dx, false);
        }}
        onPointerUp={() => {
          const d = drag.current;
          drag.current = null;
          if (!d || d.axis !== "x") return;
          swiped.current = true;
          if (d.armed) {
            place(row.current?.offsetWidth ?? 0, true);
            router.push(href);
          } else {
            place(0, true);
          }
        }}
        onPointerCancel={() => {
          drag.current = null;
          place(0, true);
        }}
      >
        {children}
      </Link>
    </div>
  );
}
