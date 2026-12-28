import type { PortfolioKey } from "@/lib/domain/crm";
import { cn } from "@/lib/utils";

const COLORS: Record<PortfolioKey, string> = {
  formation: "bg-pf-formation",
  ia: "bg-pf-ia",
  sites: "bg-pf-sites",
  caleido: "bg-pf-caleido",
  ouvre_moi: "bg-pf-ouvre-moi",
};

/** Pastille de couleur d'un portefeuille. Le nom est toujours écrit à côté. */
export function PortfolioDot({
  portfolio,
  className,
}: {
  portfolio: PortfolioKey;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block size-2 shrink-0 rounded-full", COLORS[portfolio], className)}
    />
  );
}
