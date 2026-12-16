"use client";

import Link from "next/link";
import { useLayoutEffect, useRef } from "react";

import { cn } from "@/lib/utils";

/** Dernière position du soulignement par rangée d'onglets, pour le faire glisser d'un onglet à l'autre. */
const lastIndicator = new Map<string, { left: number; width: number }>();

/**
 * Onglets sous forme de liens (adresse partageable). Sur téléphone, la rangée défile au doigt :
 * un fondu à droite indique qu'il y a d'autres onglets, et l'onglet ouvert est toujours visible.
 */
export function TabsNav({
  tabs,
  current,
  label,
}: {
  tabs: { key: string; label: string; href: string }[];
  current: string;
  label: string;
}) {
  const scroller = useRef<HTMLElement>(null);
  const indicator = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const nav = scroller.current;
    const bar = indicator.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !active || !bar) return;
    // Seule la rangée d'onglets défile, jamais la page.
    const left = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
    nav.scrollLeft = Math.max(0, left);

    // Le soulignement glisse depuis l'onglet d'avant jusqu'au nouvel onglet.
    const target = { left: active.offsetLeft, width: active.offsetWidth };
    const from = lastIndicator.get(label);
    lastIndicator.set(label, target);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!from || reduced || (from.left === target.left && from.width === target.width)) return;
    bar.style.transition = "none";
    bar.style.transform = `translateX(${from.left}px)`;
    bar.style.width = `${from.width}px`;
    bar.style.opacity = "1";
    nav.dataset.gliding = "";
    void bar.offsetWidth;
    bar.style.transition =
      "transform 280ms cubic-bezier(0.22, 1, 0.36, 1), width 280ms cubic-bezier(0.22, 1, 0.36, 1)";
    bar.style.transform = `translateX(${target.left}px)`;
    bar.style.width = `${target.width}px`;
    const done = () => {
      delete nav.dataset.gliding;
      bar.style.opacity = "0";
    };
    const timer = window.setTimeout(done, 320);
    return () => window.clearTimeout(timer);
  }, [current, label]);

  return (
    <nav
      ref={scroller}
      aria-label={label}
      className="group/tabs -mx-4 mb-6 snap-x [scrollbar-width:none] overflow-x-auto [mask-image:linear-gradient(to_right,black_calc(100%-3rem),transparent)] px-4 sm:mx-0 sm:[mask-image:none] sm:px-0"
    >
      <ul className="relative flex min-w-max gap-1 border-b border-line pr-10 sm:pr-0">
        <span
          ref={indicator}
          aria-hidden="true"
          className="pointer-events-none absolute bottom-[-1px] left-0 h-0.5 rounded-full bg-brand opacity-0"
        />
        {tabs.map((tab) => {
          const active = tab.key === current;
          return (
            <li key={tab.key} className="snap-start">
              <Link
                href={tab.href}
                scroll={false}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-semibold transition-colors duration-100",
                  active
                    ? "border-brand text-ink group-data-[gliding]/tabs:border-transparent"
                    : "border-transparent text-muted hover:text-ink active:text-ink",
                )}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
