import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** En-tête de page : titre, sous-titre et action principale. */
export function PageHeader({
  title,
  description,
  action,
  className,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div>
        <h1 className="text-2xl font-semibold tracking-[-0.02em] sm:text-3xl">{title}</h1>
        {description ? <p className="mt-1 text-muted">{description}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

/** État vide soigné (§10.4) : icône, phrase, action. */
export function EmptyState({
  icon: Icon,
  title,
  text,
  action,
}: {
  icon: LucideIcon;
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-(--radius-card) border border-dashed border-line bg-surface px-6 py-10 text-center">
      {/* Les trois joueurs du logo sur leur ligne, la balle fluo porte l'icône du sujet. */}
      <div aria-hidden="true" className="relative mb-4 h-20 w-36">
        <svg viewBox="0 0 144 80" className="absolute inset-0 size-full">
          <rect
            x="18"
            y="42"
            width="14"
            height="30"
            rx="7"
            fill="var(--color-forest)"
            opacity="0.12"
          />
          <rect
            x="40"
            y="30"
            width="14"
            height="42"
            rx="7"
            fill="var(--color-forest)"
            opacity="0.2"
          />
          <rect
            x="62"
            y="16"
            width="14"
            height="56"
            rx="7"
            fill="var(--color-forest)"
            opacity="0.32"
          />
          <line
            x1="8"
            y1="76"
            x2="136"
            y2="76"
            stroke="var(--color-line)"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
        <span className="pl-float absolute right-3 bottom-1.5 inline-flex size-12 items-center justify-center rounded-full border-2 border-forest bg-fluo text-forest-deep">
          <Icon className="size-5" />
        </span>
      </div>
      <p className="font-display font-semibold">{title}</p>
      {text ? <p className="mt-1 max-w-sm text-sm text-muted">{text}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

/** Titre de section dans une page. */
export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">{children}</h2>
      {aside}
    </div>
  );
}
