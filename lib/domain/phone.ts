/** Numéros de téléphone français : recherche, SMS. Fonctions pures. */

/** Chiffres seuls, au format national : « +33 6 12… » et « 06 12… » donnent « 0612… ». */
export function phoneDigits(value: string): string {
  return value.replace(/[^\d+]/g, "").replace(/^(?:\+33|0033)0?/, "0");
}

/** Tous les numéros écrits dans un texte libre (note, réponse, constat). */
export function phonesIn(text: string): string[] {
  const found = text.match(
    /(?:(?:\+|00)33[\s.-]?(?:\(0\)[\s.-]?)?|0)[1-9](?:[\s.-]?\d{2}){4}(?!\d)/g,
  );
  return [...new Set((found ?? []).map((p) => phoneDigits(p.replace("(0)", ""))))];
}

/** Un portable reçoit les SMS, un fixe non. */
export function isMobile(value: string): boolean {
  return /^0[67]\d{8}$/.test(phoneDigits(value));
}

/** « 0612345678 » devient « 06 12 34 56 78 ». */
export function formatPhone(value: string): string {
  const digits = phoneDigits(value);
  return /^\d{10}$/.test(digits) ? digits.replace(/(\d{2})(?=\d)/g, "$1 ") : value;
}

/** Ouvre un SMS déjà écrit ; « ?& » est compris par iPhone comme par Android. */
export function smsHref(phone: string, body: string): string {
  return `sms:${phoneDigits(phone)}?&body=${encodeURIComponent(body)}`;
}

/** Ce qui est tapé ressemble-t-il à un numéro ? Rend ses chiffres, sinon null. */
export function phoneQuery(query: string): string | null {
  if (!/^[\d\s.+()-]+$/.test(query.trim())) return null;
  const digits = phoneDigits(query);
  return digits.length >= 4 ? digits : null;
}
