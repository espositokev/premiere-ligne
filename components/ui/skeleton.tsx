import { cn } from "@/lib/utils";

/** Bloc gris qui annonce un contenu en cours de chargement (doux reflet, coupé si mouvement réduit). */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("pl-skeleton rounded-(--radius-control)", className)} />
  );
}

/**
 * Forme d'une page pendant son chargement : affichée dès le toucher, pour que l'écran
 * réponde tout de suite au lieu de rester figé le temps que le serveur réponde.
 */
export function PageSkeleton() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-6">
      <span className="sr-only">Chargement…</span>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-8 w-2/3 max-w-sm" />
        <Skeleton className="h-4 w-full max-w-md" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="flex flex-col gap-3 rounded-(--radius-card) border border-line bg-surface p-5"
          >
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
          </div>
        ))}
      </div>
    </div>
  );
}
