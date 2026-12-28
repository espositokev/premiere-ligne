"use client";

import {
  BookOpen,
  Building2,
  CalendarCheck,
  BriefcaseBusiness,
  Contact,
  Grid3x3,
  Settings,
  Sun,
  History,
  House,
  ListChecks,
  LogOut,
  TrendingUp,
  UserRound,
  Users,
  UsersRound,
  type LucideIcon,
  Search,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";

import {
  CommandPalette,
  openCommandPalette,
  type Command,
} from "@/components/layout/command-palette";

import { signOut } from "@/app/actions/auth";
import { Logo } from "@/components/brand/logo";
import { activeNavHref, type NavIcon, type NavItem } from "@/lib/domain/navigation";
import { cn } from "@/lib/utils";

const ICONS: Record<NavIcon | "building" | "contact" | "today" | "portfolio", LucideIcon> = {
  home: House,
  users: UserRound,
  teams: UsersRound,
  team: Users,
  progress: TrendingUp,
  profile: UserRound,
  building: Building2,
  contact: Contact,
  today: Sun,
  portfolio: BriefcaseBusiness,
  matrix: Grid3x3,
  dojo: BookOpen,
  settings: Settings,
  coaching: CalendarCheck,
  plan: ListChecks,
  history: History,
};

export type ShellNavItem = Omit<NavItem, "icon"> & {
  icon: NavIcon | "building" | "contact" | "today" | "portfolio";
  /** Nom court pour la barre du bas sur téléphone. */
  tabLabel?: string;
};

type AppShellProps = {
  nav: ShellNavItem[];
  /** Nom affiché sous le logo : l'entreprise, ou « Administration ». */
  contextLabel: string;
  userName: string;
  /** Lien « Changer d'espace » quand l'utilisateur a plusieurs espaces. */
  showSpacesLink: boolean;
  /** Personnes à retrouver avec Ctrl K (commerciaux suivis). */
  people?: Omit<Command, "group">[];
  /** Texte du champ de recherche. */
  searchPlaceholder?: string;
  banner?: ReactNode;
  children: ReactNode;
};

/**
 * Cadre des pages connectées : barre latérale sur ordinateur,
 * en-tête compact et barre d'onglets en bas sur mobile (§10.4).
 */
export function AppShell({
  nav,
  contextLabel,
  userName,
  showSpacesLink,
  people = [],
  searchPlaceholder,
  banner,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const commands: Command[] = [
    ...nav.map((item) => ({ label: item.label, href: item.href, group: "Pages" })),
    ...people.map((p) => ({ ...p, group: "Personnes" })),
    { label: "Mon profil", href: "/profil", group: "Compte" },
    ...(showSpacesLink ? [{ label: "Changer d'espace", href: "/espaces", group: "Compte" }] : []),
  ];
  const mobileNav = nav.slice(0, 4);
  const currentHref = activeNavHref(nav, pathname);

  return (
    <div className="flex min-h-full flex-1">
      {/* Barre latérale flottante (ordinateur) : une pilule d'icônes qui s'ouvre au survol. */}
      <aside
        aria-label="Barre latérale"
        className="group/rail fixed top-4 bottom-4 left-4 z-30 hidden w-16 flex-col overflow-hidden rounded-[2rem] bg-forest py-3 text-on-forest shadow-[0_12px_40px_rgb(7_40_32/0.22)] transition-[width] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:w-64 has-[:focus-visible]:w-64 motion-reduce:transition-none lg:flex"
      >
        <div className="px-3">
          <Link
            href={nav[0]?.href ?? "/"}
            aria-label={`Première Ligne, ${contextLabel}`}
            title={contextLabel}
            className="flex h-10 items-center gap-3 rounded-(--radius-control) px-1"
          >
            <Logo variant="dark" kind="mark" className="h-8" />
            <span className="flex min-w-0 flex-col leading-tight whitespace-nowrap opacity-0 transition-opacity duration-200 group-hover/rail:opacity-100 group-has-[:focus-visible]/rail:opacity-100">
              <span className="font-display text-base font-bold">Première Ligne</span>
              <span className="truncate text-xs font-semibold text-fluo">{contextLabel}</span>
            </span>
          </Link>
        </div>
        <div className="mt-2 px-2">
          <button type="button" onClick={openCommandPalette} className={railItemClass(false)}>
            <Search aria-hidden="true" className="size-5 shrink-0" />
            <span className={cn(railLabelClass, "flex flex-1 items-center justify-between gap-2")}>
              Rechercher
              <kbd className="rounded-md border border-on-forest/25 px-1.5 text-[11px] text-on-forest/70">
                Ctrl K
              </kbd>
            </span>
          </button>
        </div>
        <nav
          aria-label="Navigation principale"
          className="mt-2 min-h-0 flex-1 [scrollbar-width:none] overflow-x-hidden overflow-y-auto px-2 [&::-webkit-scrollbar]:hidden"
        >
          <ul className="flex flex-col gap-0.5">
            {nav.map((item) => {
              const Icon = ICONS[item.icon];
              const active = item.href === currentHref;
              return (
                <li key={item.href}>
                  <RailLink href={item.href} label={item.label} active={active}>
                    <Icon aria-hidden="true" className="size-5 shrink-0" />
                  </RailLink>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="mt-2 flex flex-col gap-0.5 border-t border-on-forest/15 px-2 pt-2">
          <p className="flex h-11 items-center gap-3 px-1.5">
            <span
              aria-hidden="true"
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-on-forest/15 font-display text-xs font-semibold"
            >
              {initials(userName)}
            </span>
            <span className="truncate text-sm font-semibold whitespace-nowrap opacity-0 transition-opacity duration-200 group-hover/rail:opacity-100 group-has-[:focus-visible]/rail:opacity-100">
              {userName}
            </span>
          </p>
          {nav.some((item) => item.href === "/profil") ? null : (
            <RailLink href="/profil" label="Mon profil">
              <UserRound aria-hidden="true" className="size-5 shrink-0" />
            </RailLink>
          )}
          {showSpacesLink ? (
            <RailLink href="/espaces" label="Changer d'espace">
              <Building2 aria-hidden="true" className="size-5 shrink-0" />
            </RailLink>
          ) : null}
          <form action={signOut}>
            <button type="submit" className={railItemClass(false)}>
              <LogOut aria-hidden="true" className="size-5 shrink-0" />
              <span className={railLabelClass}>Se déconnecter</span>
            </button>
          </form>
        </div>
      </aside>

      <CommandPalette commands={commands} placeholder={searchPlaceholder} />
      <div className="flex min-w-0 flex-1 flex-col lg:pl-24">
        {/* En-tête (mobile) */}
        <header className="sticky top-0 z-20 flex h-[calc(3.5rem+env(safe-area-inset-top,0px))] items-center justify-between border-b border-line/60 bg-surface/80 px-4 pt-[env(safe-area-inset-top,0px)] backdrop-blur-xl backdrop-saturate-150 lg:hidden [@media(prefers-reduced-transparency:reduce)]:bg-surface [@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none">
          <div className="flex min-w-0 items-center gap-2">
            <Logo kind="mark" className="h-7" />
            <span className="truncate font-display text-sm font-semibold">{contextLabel}</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={openCommandPalette}
              aria-label="Rechercher"
              className="flex size-11 items-center justify-center rounded-full text-ink active:bg-bone"
            >
              <Search aria-hidden="true" className="size-5.5" />
            </button>
            <details className="relative">
              <summary
                className="flex size-11 cursor-pointer list-none items-center justify-center rounded-full bg-forest font-display text-sm font-semibold text-on-forest [&::-webkit-details-marker]:hidden"
                aria-label="Menu du compte"
              >
                {initials(userName)}
              </summary>
              <div className="absolute right-0 mt-2 w-64 rounded-(--radius-card) border border-line bg-surface p-2 shadow-(--shadow-card)">
                {nav.length > mobileNav.length ? (
                  <ul className="mb-2 border-b border-line pb-2">
                    {nav.slice(mobileNav.length).map((item) => {
                      const Icon = ICONS[item.icon];
                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            className="flex min-h-11 items-center gap-3 rounded-(--radius-control) px-3 font-medium hover:bg-bone"
                          >
                            <Icon aria-hidden="true" className="size-5" />
                            {item.label}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
                <UserMenu userName={userName} showSpacesLink={showSpacesLink} />
              </div>
            </details>
          </div>
        </header>

        {banner}

        <main className="flex-1 px-4 pt-6 pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] sm:px-6 lg:px-10 lg:pt-10 lg:pb-12">
          <div className="mx-auto w-full max-w-5xl">{children}</div>
        </main>

        {/* Barre d'onglets flottante (mobile) */}
        {mobileNav.length > 1 ? (
          <FloatingTabBar nav={mobileNav} currentHref={currentHref} pathname={pathname} />
        ) : null}
      </div>
    </div>
  );
}

/**
 * Barre d'onglets en pilule flottante, façon application : verre dépoli, pastille fluo qui
 * glisse vers l'onglet touché dès le toucher (sans attendre la page suivante).
 */
function FloatingTabBar({
  nav,
  currentHref,
  pathname,
}: {
  nav: ShellNavItem[];
  currentHref: string | null | undefined;
  pathname: string;
}) {
  // Onglet touché, retenu tant que la page n'a pas changé : la pastille part tout de suite.
  const [pending, setPending] = useState<{ href: string; from: string } | null>(null);
  const activeHref = pending && pending.from === pathname ? pending.href : currentHref;
  const activeIndex = nav.findIndex((item) => item.href === activeHref);

  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] z-20 mx-auto max-w-md lg:hidden"
    >
      <div className="relative rounded-full border border-line/60 bg-surface/75 p-1.5 shadow-[0_8px_32px_rgb(7_40_32/0.16),0_1px_2px_rgb(7_40_32/0.08)] backdrop-blur-xl backdrop-saturate-150 [@media(prefers-reduced-transparency:reduce)]:bg-surface [@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none">
        {activeIndex >= 0 ? (
          <span
            aria-hidden="true"
            className="absolute inset-y-1.5 left-1.5 rounded-full bg-fluo transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
            style={{
              width: `calc((100% - 0.75rem) / ${nav.length})`,
              transform: `translateX(${activeIndex * 100}%)`,
            }}
          />
        ) : null}
        <ul className="relative flex">
          {nav.map((item) => {
            const Icon = ICONS[item.icon];
            const active = item.href === activeHref;
            return (
              <li key={item.href} className="min-w-0 flex-1">
                <Link
                  href={item.href}
                  aria-current={item.href === currentHref ? "page" : undefined}
                  onClick={() => {
                    if (item.href !== currentHref) setPending({ href: item.href, from: pathname });
                  }}
                  className={cn(
                    "flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-semibold transition-[color,transform] duration-150 ease-out active:scale-90 motion-reduce:active:scale-100",
                    active ? "text-ink" : "text-muted",
                  )}
                >
                  <Icon aria-hidden="true" className="size-5" strokeWidth={active ? 2.4 : 2} />
                  <span className="max-w-full truncate px-1">{item.tabLabel ?? item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}

// Particules ignorées : « Marie-Charlotte de La Rochefoucauld » donne « MR », pas « MD ».
const PARTICLES = new Set(["de", "du", "des", "la", "le", "d'", "van", "von", "da", "di"]);

function initials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  const first = words[0] ?? "";
  const last = words.slice(1).find((w) => !PARTICLES.has(w.toLowerCase()));
  // Lettre par lettre au sens de l'écran (accents, emoji) : première « graphie », pas premier octet.
  const head = (w: string | undefined) =>
    w
      ? (Array.from(new Intl.Segmenter("fr", { granularity: "grapheme" }).segment(w))[0]?.segment ??
        "")
      : "";
  return (head(first) + head(last)).toUpperCase();
}

const railLabelClass =
  "whitespace-nowrap opacity-0 transition-opacity duration-200 group-has-[:focus-visible]/rail:opacity-100 group-hover/rail:opacity-100";

function railItemClass(active: boolean) {
  return cn(
    "flex min-h-11 w-full shrink-0 items-center gap-3 overflow-hidden rounded-full px-3 text-left font-medium transition-colors duration-150",
    active
      ? "bg-fluo text-forest-deep"
      : "text-on-forest/80 hover:bg-on-forest/10 hover:text-on-forest",
  );
}

/** Lien de la barre flottante : icône seule, le nom apparaît quand la barre s'ouvre. */
function RailLink({
  href,
  label,
  active = false,
  children,
}: {
  href: string;
  label: string;
  active?: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      title={label}
      className={railItemClass(active)}
    >
      {children}
      <span className={railLabelClass}>{label}</span>
    </Link>
  );
}

function UserMenu({
  userName,
  showSpacesLink,
  dark = false,
}: {
  userName: string;
  showSpacesLink: boolean;
  dark?: boolean;
}) {
  const itemClass = cn(
    "flex min-h-11 w-full items-center gap-3 rounded-(--radius-control) px-3 text-left text-sm font-medium",
    dark
      ? "text-on-forest/85 hover:bg-on-forest/10 hover:text-on-forest"
      : "text-ink hover:bg-bone",
  );
  return (
    <div className="flex flex-col gap-1">
      <p
        className={cn(
          "truncate px-3 py-2 text-sm font-semibold",
          dark ? "text-on-forest" : "text-ink",
        )}
      >
        {userName}
      </p>
      <Link href="/profil" className={itemClass}>
        <UserRound aria-hidden="true" className="size-4" />
        Mon profil
      </Link>
      {showSpacesLink ? (
        <Link href="/espaces" className={itemClass}>
          <Building2 aria-hidden="true" className="size-4" />
          Changer d&apos;espace
        </Link>
      ) : null}
      <form action={signOut}>
        <button type="submit" className={itemClass}>
          <LogOut aria-hidden="true" className="size-4" />
          Se déconnecter
        </button>
      </form>
    </div>
  );
}
