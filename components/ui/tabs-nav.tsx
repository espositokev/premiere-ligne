"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";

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

  useEffect(() => {
    const nav = scroller.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !active) return;
    // Seule la rangée d'onglets défile, jamais la page.
    const left = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
    nav.scrollLeft = Math.max(0, left);
  }, [current]);

  return (
    <nav
      ref={scroller}
      aria-label={label}
      className="-mx-4 mb-6 snap-x [scrollbar-width:none] overflow-x-auto [mask-image:linear-gradient(to_right,black_calc(100%-3rem),transparent)] px-4 sm:mx-0 sm:[mask-image:none] sm:px-0"
    >
      <ul className="flex min-w-max gap-1 border-b border-line pr-10 sm:pr-0">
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
                    ? "border-forest text-forest-deep"
                    : "border-transparent text-muted hover:text-forest-deep active:text-forest-deep",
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
