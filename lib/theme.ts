import "server-only";

import { cookies } from "next/headers";

export const THEMES = ["light", "dark", "auto"] as const;
export type Theme = (typeof THEMES)[number];
export const THEME_COOKIE = "pl-theme";

/** Apparence choisie dans « Mon profil » ; clair par défaut. */
export async function currentTheme(): Promise<Theme> {
  const value = (await cookies()).get(THEME_COOKIE)?.value;
  return THEMES.includes(value as Theme) ? (value as Theme) : "light";
}
