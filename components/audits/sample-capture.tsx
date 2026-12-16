"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { recordAuditSample, saveAuditField } from "@/app/actions/field-audits";
import { ACTIVITY_COLOR } from "@/components/audits/sample-colors";
import { cn } from "@/lib/utils";
import {
  formatPercent,
  SAMPLE_ACTIVITIES,
  sampleBreakdown,
  secondsUntilNextSample,
  type SampleActivity,
} from "@/lib/domain/field-audit";

export type CaptureSample = { id: string; sampledAt: string; activity: string };

const INTERVALS = [5, 10, 15, 20, 30];

type WakeLockSentinelLike = { release: () => Promise<void> };
type WakeLockNavigator = Navigator & {
  wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> };
};

/** Petit signal sonore quand c'est l'heure du relevé (le navigateur l'autorise après un toucher). */
function beep(ctx: AudioContext | null) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = 880;
  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
  osc.connect(gain).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.55);
}

/**
 * Relevés de journée : toutes les N minutes, un signal ; on touche ce que fait la personne.
 * L'écran reste allumé tant que la page est ouverte (quand le navigateur le permet).
 */
export function SampleCapture({
  auditId,
  title,
  subtitle,
  intervalMinutes,
  samples,
  closeHref,
}: {
  auditId: string;
  title: string;
  subtitle: string;
  intervalMinutes: number;
  samples: CaptureSample[];
  closeHref: string;
}) {
  const [list, add] = useOptimistic(samples, (state: CaptureSample[], s: CaptureSample) => [
    ...state,
    s,
  ]);
  const [, startTransition] = useTransition();
  const [interval, setIntervalMinutes] = useState(intervalMinutes);
  const [note, setNote] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const audio = useRef<AudioContext | null>(null);
  const wakeLock = useRef<WakeLockSentinelLike | null>(null);
  const alerted = useRef(false);

  const lastAt = list.at(-1)?.sampledAt ?? null;
  const remaining = secondsUntilNextSample(lastAt, interval, now);
  const due = remaining === 0;
  const breakdown = sampleBreakdown(list);

  useEffect(() => {
    const timer = setInterval(() => {
      const t = Date.now();
      setNow(t);
      const left = secondsUntilNextSample(lastAt, interval, t);
      if (lastAt && left === 0 && !alerted.current) {
        alerted.current = true;
        beep(audio.current);
        navigator.vibrate?.([200, 100, 200]);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [lastAt, interval]);

  useEffect(() => {
    return () => {
      void wakeLock.current?.release().catch(() => undefined);
    };
  }, []);

  /** Au premier toucher : autorise le son et garde l'écran allumé. */
  function prepare() {
    if (!audio.current && typeof AudioContext !== "undefined") audio.current = new AudioContext();
    void audio.current?.resume();
    const nav = navigator as WakeLockNavigator;
    if (!wakeLock.current && nav.wakeLock) {
      nav.wakeLock
        .request("screen")
        .then((lock) => {
          wakeLock.current = lock;
        })
        .catch(() => undefined);
    }
  }

  function record(activity: SampleActivity) {
    prepare();
    const text = note;
    setNote("");
    alerted.current = false;
    startTransition(async () => {
      add({ id: `tmp-${Date.now()}`, sampledAt: new Date().toISOString(), activity });
      const result = await recordAuditSample({ audit_id: auditId, activity, note: text });
      if (!result.ok) toast.error(result.message);
    });
  }

  function changeInterval(minutes: number) {
    prepare();
    setIntervalMinutes(minutes);
    void saveAuditField({
      table: "field_audits",
      id: auditId,
      field: "sample_interval_minutes",
      value: String(minutes),
    }).then((r) => {
      if (!r.ok) toast.error(r.message);
    });
  }

  const mm = Math.floor(remaining / 60);
  const ss = String(remaining % 60).padStart(2, "0");

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-bone">
      <header className="bg-forest px-4 pt-[calc(env(safe-area-inset-top,0px)+0.75rem)] pb-4 text-bone">
        <div className="mx-auto flex max-w-2xl items-start gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="truncate text-sm text-bone/75">{subtitle}</p>
            <h1 className="truncate font-display text-xl font-bold">{title}</h1>
          </div>
          <Link
            href={closeHref}
            aria-label="Quitter les relevés"
            className="-mr-1 flex size-11 shrink-0 items-center justify-center rounded-full text-bone/80 hover:bg-white/10"
          >
            <X aria-hidden="true" className="size-6" />
          </Link>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-5">
        <div className="mx-auto flex max-w-2xl flex-col gap-4">
          <div
            className={cn(
              "flex flex-col gap-4 rounded-(--radius-card) bg-surface p-4",
              due && lastAt ? "border-2 border-forest ring-4 ring-fluo" : "border-2 border-forest",
            )}
          >
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-lg font-bold">Que fait-elle maintenant ?</h2>
              <span className="shrink-0 text-xs text-muted tabular-nums">
                relevé {list.length + 1}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {SAMPLE_ACTIVITIES.map((a) => (
                <button
                  key={a.key}
                  type="button"
                  onClick={() => record(a.key)}
                  className="min-h-14 rounded-(--radius-control) border border-line bg-bone px-3 text-[15px] font-semibold text-forest-deep transition-transform duration-100 active:scale-[0.97] active:bg-forest active:text-bone"
                >
                  {a.label}
                </button>
              ))}
            </div>
            <label className="flex flex-col gap-1.5 text-sm text-muted" htmlFor="sample-note">
              Un mot (facultatif)
              <input
                id="sample-note"
                value={note}
                onChange={(e) => setNote(e.currentTarget.value)}
                maxLength={300}
                autoComplete="off"
                placeholder="Ex. recopie le salon dans le CRM"
                className="min-h-12 rounded-(--radius-control) border border-line bg-bone px-4 text-base text-forest-deep outline-none focus:border-forest"
              />
            </label>
          </div>

          <p role="status" className="text-center text-sm text-muted">
            {lastAt ? (
              due ? (
                <strong className="text-forest-deep">C&apos;est l&apos;heure du relevé</strong>
              ) : (
                <>
                  Prochain relevé dans{" "}
                  <strong className="text-forest-deep tabular-nums">
                    {mm}:{ss}
                  </strong>
                </>
              )
            ) : (
              "Touchez ce que fait la personne pour lancer le premier relevé."
            )}
          </p>

          <div
            className="flex flex-wrap items-center justify-center gap-2"
            role="group"
            aria-label="Intervalle entre deux relevés"
          >
            {INTERVALS.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={interval === m}
                onClick={() => changeInterval(m)}
                className={cn(
                  "min-h-10 rounded-full border px-3.5 text-sm font-semibold",
                  interval === m
                    ? "border-forest bg-forest text-bone"
                    : "border-line bg-surface text-forest-deep",
                )}
              >
                {m} min
              </button>
            ))}
          </div>

          {breakdown.total > 0 ? (
            <div className="flex flex-col gap-3 rounded-(--radius-card) border border-line bg-surface p-4">
              <h2 className="font-display font-bold">
                Sa journée, après {breakdown.total} relevé{breakdown.total > 1 ? "s" : ""}
              </h2>
              <div aria-hidden="true" className="flex h-3.5 gap-0.5 overflow-hidden rounded-full">
                {breakdown.items.map((item) => (
                  <span
                    key={item.key}
                    className={ACTIVITY_COLOR[item.key]}
                    style={{ flexGrow: item.count }}
                  />
                ))}
              </div>
              <ul className="flex flex-col gap-1 text-sm">
                {breakdown.items.map((item) => (
                  <li key={item.key} className="flex justify-between gap-3">
                    <span className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className={cn("size-2.5 rounded-sm", ACTIVITY_COLOR[item.key])}
                      />
                      {item.label}
                    </span>
                    <span className="font-semibold tabular-nums">{formatPercent(item.share)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <p className="text-center text-xs text-muted">
            Gardez cette page ouverte : l&apos;écran reste allumé et un signal sonne à chaque
            relevé.
          </p>
        </div>
      </div>
    </div>
  );
}
