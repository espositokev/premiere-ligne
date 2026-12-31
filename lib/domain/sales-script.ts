/**
 * Script de vente : un texte Markdown simple, le même pour toutes les fiches d'un portefeuille.
 * On le découpe ici et on y met les informations de la fiche. Fonctions pures.
 */

export type ScriptStep = { text: string; notes: string[] };
export type ScriptBlock =
  | { kind: "text"; text: string }
  | { kind: "steps"; items: ScriptStep[] }
  | { kind: "table"; header: string[]; rows: string[][] }
  | { kind: "message"; text: string }
  | { kind: "tasks"; items: string[] };
export type ScriptSection = { title: string; blocks: ScriptBlock[] };

/** Morceau de texte, avec sa façon d'être affiché. */
export type ScriptPart = {
  text: string;
  bold: boolean;
  /** Consigne pour l'appelant : ne se dit pas. */
  aside: boolean;
  /** Entre guillemets : se dit à voix haute. */
  spoken: boolean;
  /** Crochet resté vide. */
  missing: boolean;
};
export type ScriptValues = Record<string, string | null>;

/** « [nombre d’avis Google] » et « [Nombre d'avis google] » sont le même crochet. */
const slotKey = (name: string) => name.replace(/’/g, "'").replace(/\s+/g, " ").trim().toLowerCase();

const cells = (line: string) =>
  line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());

/** Découpe le script en parties (titres « ### ») ; ce qui précède le premier titre est l'entrée. */
export function parseScript(source: string): { intro: string[]; sections: ScriptSection[] } {
  const intro: string[] = [];
  const sections: ScriptSection[] = [];
  let blocks: ScriptBlock[] | null = null;
  const lines = source.replace(/\r/g, "").split("\n");

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const text = line.trim();
    if (!text || /^-{3,}$/.test(text)) continue;
    const title = /^#{1,6}\s+(.+)$/.exec(text);
    if (title) {
      blocks = [];
      sections.push({ title: title[1]!, blocks });
      continue;
    }
    if (!blocks) {
      intro.push(text);
      continue;
    }
    const last = blocks.at(-1);
    const task = /^- \[[ xX]\]\s+(.+)$/.exec(text);
    const step = /^\d+\.\s+(.+)$/.exec(text);
    const note = /^-\s+(.+)$/.exec(text);
    if (task) {
      if (last?.kind === "tasks") last.items.push(task[1]!);
      else blocks.push({ kind: "tasks", items: [task[1]!] });
    } else if (step) {
      const item = { text: step[1]!, notes: [] };
      if (last?.kind === "steps") last.items.push(item);
      else blocks.push({ kind: "steps", items: [item] });
    } else if (note && last?.kind === "steps") {
      last.items.at(-1)!.notes.push(note[1]!);
    } else if (text.startsWith(">")) {
      const quoted = text.replace(/^>\s?/, "");
      if (last?.kind === "message") last.text += `\n${quoted}`;
      else blocks.push({ kind: "message", text: quoted });
    } else if (text.startsWith("|")) {
      const separator = /^\|[\s|:-]+\|$/.test(lines[i + 1]?.trim() ?? "");
      if (separator) {
        blocks.push({ kind: "table", header: cells(text), rows: [] });
        i += 1;
      } else if (last?.kind === "table") last.rows.push(cells(text));
    } else {
      blocks.push({ kind: "text", text: note?.[1] ?? text });
    }
  }
  return { intro, sections };
}

/** Remplace les crochets connus ; ceux qui manquent restent écrits tels quels. */
export function fillSlots(text: string, values: ScriptValues): string {
  return text.replace(/\[([^\]]+)\]/g, (whole, name: string) => values[slotKey(name)] || whole);
}

/** Noms des crochets encore vides dans un texte déjà rempli. */
export function emptySlots(text: string): string[] {
  return [...new Set([...text.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]!))];
}

/** Prépare une phrase pour l'affichage : gras, consigne, parole, crochet vide. */
export function scriptParts(text: string, values: ScriptValues): ScriptPart[] {
  const parts: ScriptPart[] = [];
  let bold = false;
  let aside = false;
  let spoken = false;
  for (const token of fillSlots(text, values).split(/(\*\*|\*|«|»|\[[^\]]+\])/)) {
    if (!token) continue;
    if (token === "**") bold = !bold;
    else if (token === "*") aside = !aside;
    else {
      // Les guillemets s'affichent avec la phrase qu'ils entourent.
      if (token === "«") spoken = true;
      const missing = /^\[[^\]]+\]$/.test(token);
      const last = parts.at(-1);
      if (
        last &&
        !missing &&
        !last.missing &&
        last.bold === bold &&
        last.aside === aside &&
        last.spoken === spoken
      ) {
        last.text += token;
      } else parts.push({ text: token, bold, aside, spoken, missing });
      if (token === "»") spoken = false;
    }
  }
  return parts;
}

/** « 14:30 » se dit « 14 h 30 », « 12:00 » se dit « 12 h ». */
export function spokenTime(time: string | null | undefined): string | null {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)/.exec(time ?? "");
  if (!match) return null;
  return match[2] === "00" ? `${Number(match[1])} h` : `${Number(match[1])} h ${match[2]}`;
}

const quoted = (phrase: string) => `« ${phrase.replace(/^[«"\s]+|[»"\s]+$/g, "")} »`;

/**
 * Le script d'une fiche : ses phrases à elle remplacent celles du modèle, et la partie « deux
 * versions » n'apparaît que s'il y en a deux.
 */
export function scriptForDeal(
  source: string,
  own: { phrase3?: string; phrase4?: string; version2?: string; hasVersion2: boolean },
): { intro: string[]; sections: ScriptSection[] } {
  const script = parseScript(source);
  const isVersion2 = (s: ScriptSection) => /deux versions/i.test(s.title);
  const sections = script.sections
    .filter((s) => own.hasVersion2 || !isVersion2(s))
    .map((section, index) => ({
      ...section,
      blocks: section.blocks.map((block) => {
        if (block.kind !== "steps") return block;
        const items = block.items.map((item, i) => {
          if (index === 0 && i === 2 && own.phrase3)
            return { text: quoted(own.phrase3), notes: [] };
          if (index === 0 && i === 3 && own.phrase4)
            // La consigne « s'il a déjà un site » ne sert plus ; celle sur le silence, si.
            return { text: quoted(own.phrase4), notes: item.notes.filter((n) => !n.includes("«")) };
          if (isVersion2(section) && own.version2 && /ce qu.elle a de plus/i.test(item.text))
            return { ...item, text: quoted(own.version2) };
          return item;
        });
        return { ...block, items };
      }),
    }));
  return { intro: script.intro, sections };
}

/** Le SMS du script, crochets remplis ; null s'il n'y en a pas. */
export function scriptMessage(sections: ScriptSection[], values: ScriptValues): string | null {
  for (const section of sections)
    for (const block of section.blocks)
      if (block.kind === "message") return fillSlots(block.text, values);
  return null;
}

/** Valeurs des crochets tirées de la fiche ; ce qui manque reste vide, rien n'est inventé. */
export function scriptValues(input: {
  contact: string | null;
  company: string;
  reviews?: string;
  rating?: string;
  callback?: string;
  mockupUrl: string | null;
}): ScriptValues {
  const contact = input.contact?.trim() || null;
  // Un aperçu claude.ai n'est pas un lien à donner à un client.
  const url =
    input.mockupUrl && !/\bclaude\.(ai|com)\b/i.test(input.mockupUrl) ? input.mockupUrl : null;
  return {
    "prénom nom": contact,
    prénom: contact?.split(/\s+/)[0] ?? null,
    entreprise: input.company,
    "nombre d'avis google": input.reviews || null,
    "note google": input.rating?.replace(".", ",") || null,
    "heure du rappel": spokenTime(input.callback),
    "lien du site": url,
  };
}
