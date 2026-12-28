/**
 * Page publique du guide : ouverte partout sauf sur le vrai site, où elle attend l'accord du
 * fondateur (Kbis et mentions légales). Pour l'ouvrir : GUIDE_OPEN=1 dans Vercel, puis redéployer.
 */
export function guideOpen(): boolean {
  return process.env.VERCEL_ENV !== "production" || process.env.GUIDE_OPEN === "1";
}
