/** Suivi des contacts du guide : fonctions pures, testées. */

export type GuideContact = {
  id: string;
  firstName: string;
  company: string;
  email: string;
  phone: string | null;
  /** La personne accepte d'être recontactée. */
  consent: boolean;
  requestedAt: string;
  downloaded: boolean;
  contactedAt: string | null;
  /** Fiche du portefeuille Formation, quand la personne accepte d'être rappelée. */
  dealId: string | null;
};

/** Durée de conservation d'un contact sans échange (recommandation CNIL : 3 ans). */
export const GUIDE_CONTACT_RETENTION_YEARS = 3;

/** Au-delà de ce nombre de nouveaux contacts en une heure, le formulaire se met en pause (robots). */
export const GUIDE_MAX_NEW_CONTACTS_PER_HOUR = 60;

export function guideContactsPurgeLimit(now: Date): Date {
  const limit = new Date(now);
  limit.setUTCFullYear(limit.getUTCFullYear() - GUIDE_CONTACT_RETENTION_YEARS);
  return limit;
}

/**
 * Trois groupes : à rappeler (la plus ancienne demande d'abord), déjà rappelés (le plus récent
 * d'abord), et ceux qui n'ont pas donné leur accord : on ne les démarche pas.
 */
export function groupGuideContacts(contacts: readonly GuideContact[]) {
  const toCall = contacts
    .filter((c) => c.consent && !c.contactedAt)
    .sort((a, b) => a.requestedAt.localeCompare(b.requestedAt));
  const called = contacts
    .filter((c) => c.consent && c.contactedAt)
    .sort((a, b) => (b.contactedAt ?? "").localeCompare(a.contactedAt ?? ""));
  const noConsent = contacts
    .filter((c) => !c.consent)
    .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  return { toCall, called, noConsent };
}

/** Lien d'appel : « 06 12 34 56 78 » donne « tel:0612345678 ». */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}
