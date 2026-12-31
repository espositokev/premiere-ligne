"use client";

import { Check, ChevronRight, Clock, Copy } from "lucide-react";
import { startTransition, useState } from "react";
import { toast } from "sonner";

import { saveCallbackTime } from "@/app/actions/crm";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/form-controls";
import {
  emptySlots,
  fillSlots,
  scriptParts,
  spokenTime,
  type ScriptBlock,
  type ScriptSection,
  type ScriptValues,
} from "@/lib/domain/sales-script";
import { initialFormState } from "@/lib/forms";
import { cn } from "@/lib/utils";

/**
 * Aide au discours, lue pendant l'appel : ce qui se dit est en grand, les consignes sont discrètes.
 * Le premier appel est ouvert, le reste se déplie.
 */
export function SalesScript({
  dealId,
  intro,
  sections,
  values: saved,
  callback,
  warning,
}: {
  dealId: string;
  intro: string[];
  sections: ScriptSection[];
  values: ScriptValues;
  /** Heure de rappel notée sur la fiche, « 14:30 ». */
  callback: string;
  /** Point à vérifier avant de lire la phrase 3. */
  warning: string | null;
}) {
  const [time, setTime] = useState(callback);
  const values = { ...saved, "heure du rappel": spokenTime(time) };
  const [first, ...rest] = sections;
  if (!first) return null;

  function saveTime() {
    if (time === callback) return;
    const data = new FormData();
    data.set("deal_id", dealId);
    data.set("heure", time);
    startTransition(async () => {
      try {
        const result = await saveCallbackTime(initialFormState, data);
        if (result.status === "error") toast.error(result.message);
      } catch {
        toast.error("Heure non enregistrée. Vérifiez votre connexion et réessayez.");
      }
    });
  }

  return (
    <section aria-label="Script de vente">
      <h2 className="mb-2 text-lg font-semibold">Script de vente</h2>
      <div className="overflow-hidden rounded-(--radius-card) border border-line bg-surface">
        <label className="flex min-h-14 items-center gap-3 border-b border-line bg-fluo/20 px-4 py-2">
          <Clock aria-hidden="true" className="size-5 shrink-0 text-brand" />
          <span className="flex-1 font-semibold">Heure du rappel</span>
          <input
            type="time"
            value={time}
            onChange={(event) => setTime(event.target.value)}
            onBlur={saveTime}
            className="min-h-11 rounded-(--radius-control) border border-line bg-surface px-3 text-base tabular-nums focus-visible:border-brand focus-visible:outline-none"
          />
        </label>
        <Part section={first} values={values} intro={intro} warning={warning} open />
        {rest.map((section) => (
          <Part key={section.title} section={section} values={values} />
        ))}
      </div>
    </section>
  );
}

function Part({
  section,
  values,
  intro = [],
  warning = null,
  open = false,
}: {
  section: ScriptSection;
  values: ScriptValues;
  intro?: string[];
  warning?: string | null;
  open?: boolean;
}) {
  // Un tableau à trois colonnes se consulte, il ne se lit pas au téléphone.
  const reference = section.blocks.some((b) => b.kind === "table" && b.header.length > 2);
  return (
    <details open={open} className="group border-b border-line last:border-b-0">
      <summary className="flex min-h-13 cursor-pointer list-none items-center gap-2.5 px-4 font-semibold hover:bg-bone [&::-webkit-details-marker]:hidden">
        <ChevronRight
          aria-hidden="true"
          className="size-4 shrink-0 transition-transform duration-150 group-open:rotate-90 motion-reduce:transition-none"
        />
        {section.title}
      </summary>
      <div className="flex flex-col gap-4 px-4 pt-1 pb-5">
        {intro.map((text) => (
          <p key={text} className="text-sm text-muted">
            <Phrase text={text} values={values} />
          </p>
        ))}
        {warning ? (
          <p className="rounded-(--radius-control) bg-warning/20 px-3 py-2 text-sm">{warning}</p>
        ) : null}
        {section.blocks.map((block, i) => (
          <Block key={i} block={block} values={values} quiet={reference} />
        ))}
      </div>
    </details>
  );
}

function Block({
  block,
  values,
  quiet,
}: {
  block: ScriptBlock;
  values: ScriptValues;
  quiet: boolean;
}) {
  switch (block.kind) {
    case "text":
      return (
        <p>
          <Phrase text={block.text} values={values} quiet={quiet} />
        </p>
      );
    case "steps":
      return (
        <ol className="flex flex-col gap-4">
          {block.items.map((item, i) => (
            <li key={i} className="flex gap-3">
              <span
                aria-hidden="true"
                className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-bone text-sm font-semibold tabular-nums"
              >
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p>
                  <Phrase text={item.text} values={values} />
                </p>
                {item.notes.map((note) => (
                  <p key={note} className="mt-1 text-sm text-muted">
                    <Phrase text={note} values={values} />
                  </p>
                ))}
              </div>
            </li>
          ))}
        </ol>
      );
    case "table":
      return (
        <ul className="-mx-4 divide-y divide-line border-y border-line">
          {block.rows.map((row, i) => (
            <li
              key={i}
              className={cn(
                "grid gap-x-6 gap-y-1.5 px-4 py-3",
                row.length > 2 ? "sm:grid-cols-3" : "sm:grid-cols-[2fr_3fr]",
              )}
            >
              {row.map((cell, j) => (
                <div key={j} className="min-w-0">
                  {row.length > 2 ? (
                    <p className="text-xs font-semibold text-muted">{block.header[j]}</p>
                  ) : null}
                  <p className={j === 0 ? "text-muted" : undefined}>
                    <Phrase text={cell} values={values} quiet={j === 0 || row.length > 2} />
                  </p>
                </div>
              ))}
            </li>
          ))}
        </ul>
      );
    case "message":
      return <Message text={fillSlots(block.text, values)} />;
    case "tasks":
      return (
        <ul>
          {block.items.map((item) => (
            <li key={item}>
              <label className="flex min-h-11 cursor-pointer items-center gap-3">
                <Checkbox />
                <span className="min-w-0 flex-1">{item}</span>
              </label>
            </li>
          ))}
        </ul>
      );
  }
}

/** Le SMS : copiable seulement quand plus aucun crochet n'est vide. */
function Message({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const missing = emptySlots(text);
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="w-full rounded-(--radius-card) bg-bone px-4 py-3 break-words whitespace-pre-wrap">
        <Phrase text={text} values={{}} quiet />
      </p>
      <Button
        type="button"
        disabled={missing.length > 0}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            toast.success("SMS copié");
            setTimeout(() => setCopied(false), 2500);
          } catch {
            toast.error("La copie a échoué. Réessayez.");
          }
        }}
      >
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        {copied ? "Copié" : "Copier le SMS"}
      </Button>
      {missing.length ? (
        <p className="text-sm text-muted">Avant de le copier, il manque : {missing.join(", ")}.</p>
      ) : null}
    </div>
  );
}

/** Un guillemet ou un « ? » ne doit jamais se retrouver seul à la ligne. */
const unbroken = (text: string) =>
  text
    .replace(/« /g, "«\u00a0")
    .replace(/ (?=[»?!:;€])/g, "\u00a0")
    .replace(/(\d) h (?=\d)/g, "$1\u00a0h\u00a0");

function Phrase({
  text,
  values,
  quiet = false,
}: {
  text: string;
  values: ScriptValues;
  /** Taille normale, même pour une phrase entre guillemets. */
  quiet?: boolean;
}) {
  return scriptParts(text, values).map((part, i) => (
    <span
      key={i}
      className={cn(
        part.bold && "font-bold",
        part.aside && "text-sm text-muted",
        part.spoken && !part.aside && !quiet && "text-xl leading-snug font-medium text-ink",
        part.missing && "rounded bg-warning/35 px-1 font-semibold text-ink",
      )}
    >
      {unbroken(part.text)}
    </span>
  ));
}
