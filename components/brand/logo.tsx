import { cn } from "@/lib/utils";

type LogoProps = {
  /** "light" : sur fond clair (encre forêt). "dark" : sur fond forêt (encre os). */
  variant?: "light" | "dark";
  /** "full" : marque + nom. "mark" : marque seule (icône). */
  kind?: "full" | "mark";
  className?: string;
};

/**
 * Marque Première Ligne (décembre 2026) : trois joueurs penchés vers l'avant, de plus en plus
 * grands, posés sur le terrain, avec un petit ballon devant eux. La progression, la poussée
 * collective et « là où ça se joue ». Le ballon est la seule touche de fluo. Le nom est écrit
 * en Sora plutôt que dans le SVG, pour ne pas dépendre des polices de l'appareil.
 */
export function Logo({ variant = "light", kind = "full", className }: LogoProps) {
  const ink = variant === "light" ? "var(--pl-brand)" : "var(--pl-on-forest)";
  const text = variant === "light" ? "text-ink" : "text-on-forest";
  const dark = variant === "dark";

  const mark = (
    <svg
      viewBox="0 0 100 100"
      className="h-full w-auto shrink-0"
      aria-hidden="true"
      focusable="false"
    >
      <Player x={6} y={50} h={32} fill={ink} opacity={dark ? 0.35 : 0.3} />
      <Player x={29} y={34} h={48} fill={ink} opacity={dark ? 0.6 : 0.55} />
      <Player x={52} y={16} h={66} fill={ink} />
      {dark ? null : (
        <ellipse
          cx="86"
          cy="77"
          rx="10.5"
          ry="8"
          transform="rotate(-20 86 77)"
          fill="var(--pl-forest)"
        />
      )}
      <ellipse
        cx="86"
        cy="77"
        rx="8"
        ry="5.5"
        transform="rotate(-20 86 77)"
        fill="var(--pl-fluo)"
      />
      <rect
        x="2"
        y="86"
        width="96"
        height="5"
        rx="2.5"
        fill={ink}
        fillOpacity={dark ? 0.45 : 0.3}
      />
    </svg>
  );

  if (kind === "mark") {
    return (
      <span role="img" aria-label="Première Ligne" className={cn("inline-flex h-8", className)}>
        {mark}
      </span>
    );
  }

  return (
    <span
      role="img"
      aria-label="Première Ligne"
      className={cn("inline-flex h-9 items-center gap-2", className)}
    >
      {mark}
      <span
        className={cn(
          "font-display text-[1.15em] leading-none font-semibold tracking-[-0.03em] whitespace-nowrap",
          text,
        )}
        aria-hidden="true"
      >
        Première Ligne
      </span>
    </span>
  );
}

/** Un joueur : une gélule penchée vers l'avant, pivotée autour de ses appuis. */
function Player({
  x,
  y,
  h,
  fill,
  opacity = 1,
}: {
  x: number;
  y: number;
  h: number;
  fill: string;
  opacity?: number;
}) {
  const w = 17;
  return (
    <rect
      x={x}
      y={y}
      width={w}
      height={h}
      rx={w / 2}
      fill={fill}
      fillOpacity={opacity}
      transform={`rotate(16 ${x + w / 2} ${y + h})`}
    />
  );
}
