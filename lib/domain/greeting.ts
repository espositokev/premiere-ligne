/**
 * Salutation en tête de l'accueil, à l'heure de Paris : « Bonjour Julien », « Bonsoir Julien ».
 * Fonction pure.
 */
export function greeting(firstName: string, now: Date): string {
  const hour = Number(
    new Intl.DateTimeFormat("fr-FR", {
      hour: "numeric",
      hourCycle: "h23",
      timeZone: "Europe/Paris",
    })
      .formatToParts(now)
      .find((part) => part.type === "hour")?.value ?? 12,
  );
  const word = hour >= 18 || hour < 4 ? "Bonsoir" : "Bonjour";
  const name = firstName.trim();
  return name ? `${word} ${name}` : word;
}
