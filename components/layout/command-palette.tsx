"use client";

import { CornerDownLeft, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { phoneQuery } from "@/lib/domain/phone";
import { cn } from "@/lib/utils";

export type Command = {
  label: string;
  href: string;
  group: string;
  hint?: string;
  /** Mots qui retrouvent la ligne sans être affichés (ville, métier…). */
  keywords?: string;
  /** Numéros de téléphone, chiffres seuls. */
  phones?: string[];
};

/** Sans accents ni majuscules : « equipe » trouve « Équipe ». */
function fold(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

/**
 * Palette de commandes (Ctrl K ou ⌘ K) : on tape quelques lettres, on va à la page ou à la
 * fiche voulue. Flèches pour choisir, Entrée pour ouvrir, Échap pour fermer.
 */
export function CommandPalette({
  commands,
  placeholder = "Aller à une page, chercher un commercial…",
}: {
  commands: Command[];
  placeholder?: string;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);

  const results = useMemo(() => {
    const q = fold(query.trim());
    const digits = phoneQuery(query);
    if (digits) {
      const called = commands.filter((c) => c.phones?.some((p) => p.includes(digits)));
      if (called.length) return called.slice(0, 12);
    }
    const list = q
      ? commands.filter((c) =>
          fold(`${c.label} ${c.hint ?? ""} ${c.group} ${c.keywords ?? ""}`).includes(q),
        )
      : commands;
    return list.slice(0, 12);
  }, [commands, query]);

  function open() {
    setQuery("");
    setIndex(0);
    dialog.current?.showModal();
    input.current?.focus();
  }

  function go(command: Command | undefined) {
    if (!command) return;
    dialog.current?.close();
    router.push(command.href);
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (dialog.current?.open) dialog.current.close();
        else open();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    function onOpen() {
      open();
    }
    window.addEventListener("pl:open-palette", onOpen);
    return () => window.removeEventListener("pl:open-palette", onOpen);
  });

  return (
    <dialog
      ref={dialog}
      aria-label="Rechercher une page ou une personne"
      className="m-auto mt-3 w-[min(36rem,calc(100vw-2rem))] max-w-none overflow-hidden rounded-2xl border border-line bg-surface p-0 text-ink shadow-[0_24px_64px_rgb(7_40_32/0.28)] backdrop:bg-forest-deep/35 sm:mt-[12vh]"
      onClick={(event) => {
        if (event.target === dialog.current) dialog.current?.close();
      }}
    >
      <div className="flex items-center gap-3 border-b border-line px-4">
        <Search aria-hidden="true" className="size-5 shrink-0 text-muted" />
        <input
          ref={input}
          value={query}
          onChange={(event) => {
            setQuery(event.currentTarget.value);
            setIndex(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setIndex((i) => Math.min(results.length - 1, i + 1));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setIndex((i) => Math.max(0, i - 1));
            } else if (event.key === "Enter") {
              event.preventDefault();
              go(results[index]);
            }
          }}
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-results"
          aria-activedescendant={results[index] ? `palette-${index}` : undefined}
          autoComplete="off"
          placeholder={placeholder}
          enterKeyHint="go"
          className="min-h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted"
        />
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          className="min-h-11 shrink-0 px-1 text-sm font-semibold text-link lg:hidden"
        >
          Fermer
        </button>
        <kbd className="hidden rounded-md border border-line px-1.5 py-0.5 text-xs text-muted lg:block">
          Échap
        </kbd>
      </div>
      <ul id="palette-results" role="listbox" className="max-h-[50vh] overflow-y-auto p-2">
        {results.length === 0 ? (
          <li className="px-3 py-6 text-center text-sm text-muted">Rien ne correspond.</li>
        ) : null}
        {results.map((command, i) => {
          const header = i === 0 || results[i - 1]?.group !== command.group ? command.group : null;
          return (
            <li key={`${command.group}-${command.href}`} role="presentation">
              {header ? (
                <p className="px-3 pt-2 pb-1 text-xs font-semibold text-muted">{header}</p>
              ) : null}
              <button
                id={`palette-${i}`}
                type="button"
                role="option"
                aria-selected={i === index}
                onMouseMove={() => setIndex(i)}
                onClick={() => go(command)}
                className={cn(
                  "flex min-h-11 w-full items-center gap-3 rounded-(--radius-control) px-3 text-left",
                  i === index && "bg-bone",
                )}
              >
                <span className="min-w-0 flex-1 truncate font-medium">{command.label}</span>
                {command.hint ? (
                  <span className="truncate text-sm text-muted">{command.hint}</span>
                ) : null}
                {i === index ? (
                  <CornerDownLeft aria-hidden="true" className="size-4 shrink-0 text-muted" />
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
    </dialog>
  );
}

/** Ouvre la palette depuis un bouton (barre latérale). */
export function openCommandPalette() {
  window.dispatchEvent(new Event("pl:open-palette"));
}
