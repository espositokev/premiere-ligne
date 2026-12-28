import Link from "next/link";

import { PortfolioDot } from "@/components/crm/portfolio-dot";
import { PORTFOLIOS, type AgendaItem } from "@/lib/domain/crm";
import { cn } from "@/lib/utils";

/** Tout ce qu'il y a à faire, une ligne par action : le nom d'abord, l'action à droite. */
export function AgendaList({ items }: { items: AgendaItem[] }) {
  return (
    <ul className="pl-stagger divide-y divide-line overflow-hidden rounded-(--radius-card) border border-line bg-surface">
      {items.map((item) => (
        <li key={item.key}>
          <Link
            href={`/admin/fiches/${item.dealId}`}
            className="flex min-h-16 items-center justify-between gap-3 px-4 py-3 transition-colors duration-100 hover:bg-bone active:bg-bone"
          >
            <span className="min-w-0">
              <span className="block truncate font-semibold">{item.name}</span>
              <span className="flex items-center gap-2 text-sm text-muted">
                <PortfolioDot portfolio={item.portfolio} />
                <span className="truncate">
                  {PORTFOLIOS[item.portfolio].short} · {item.detail}
                </span>
              </span>
            </span>
            <span
              className={cn(
                "shrink-0 text-sm font-semibold tabular-nums",
                item.late ? "text-danger" : "text-link",
              )}
            >
              {item.aside}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
