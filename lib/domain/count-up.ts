/**
 * Chiffres qui défilent : on repère le premier nombre d'un texte affiché (« 45 % », « 1,7 »,
 * « 12 / 40 »), puis on reconstruit le texte pour une valeur intermédiaire, au même format.
 */
export type DisplayNumber = { prefix: string; value: number; decimals: number; suffix: string };

export function parseDisplayNumber(text: string): DisplayNumber | null {
  const match = /^(\D*?)(-?\d+(?:[.,]\d+)?)(.*)$/s.exec(text);
  if (!match) return null;
  const [, prefix = "", raw = "", suffix = ""] = match;
  const decimals = raw.includes(",") || raw.includes(".") ? (raw.split(/[.,]/)[1]?.length ?? 0) : 0;
  return { prefix, value: Number(raw.replace(",", ".")), decimals, suffix };
}

/** Courbe qui démarre vite et ralentit à l'arrivée. */
export function easeOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return 1 - (1 - x) ** 3;
}

export function formatDisplayNumber(n: DisplayNumber, progress: number): string {
  const current = n.value * easeOutCubic(progress);
  const text = current.toFixed(n.decimals).replace(".", ",");
  return `${n.prefix}${text}${n.suffix}`;
}
