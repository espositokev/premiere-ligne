"use client";

import { format } from "date-fns";
import { Camera, Check, Mic, Square, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import {
  captureAuditStep,
  saveAuditField,
  toggleAuditStepTag,
  transcribeAuditVoice,
} from "@/app/actions/field-audits";
import { uploadAuditFile } from "@/components/audits/upload-file";
import { cn } from "@/lib/utils";
import {
  formatMinutes,
  STEP_TAGS,
  stepDurations,
  tagLabel,
  toggleTag,
  type StepTag,
} from "@/lib/domain/field-audit";

export type CaptureStep = {
  id: string;
  capturedAt: string | null;
  quickNote: string | null;
  tags: string[];
  photoCount: number;
  voiceCount: number;
  transcript: string | null;
};

type Change = { type: "add"; step: CaptureStep } | { type: "tag"; id: string; tag: StepTag };

function reduce(steps: CaptureStep[], change: Change): CaptureStep[] {
  if (change.type === "add") return [...steps, change.step];
  return steps.map((s) => (s.id === change.id ? { ...s, tags: toggleTag(s.tags, change.tag) } : s));
}

const TAG_DOT: Record<StepTag, string> = {
  attente: "bg-warning",
  ressaisie: "bg-danger",
  irritant: "bg-danger",
  idee: "bg-forest-light",
};

function recorderType(): { mime: string; ext: string } {
  if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("audio/mp4")) {
    return { mime: "audio/mp4", ext: "m4a" };
  }
  return { mime: "audio/webm", ext: "webm" };
}

/**
 * Prise de notes sur le terrain : une frise d'étapes horodatées. Tout (note, étiquettes, photo,
 * note vocale) s'applique à l'étape en cours ; « Étape suivante » en ouvre une nouvelle.
 */
export function FieldCapture({
  auditId,
  title,
  subtitle,
  steps,
  closeHref,
  stageId = null,
}: {
  stageId?: string | null;
  auditId: string;
  title: string;
  subtitle: string;
  steps: CaptureStep[];
  closeHref: string;
}) {
  const [list, apply] = useOptimistic(steps, reduce);
  const [, startTransition] = useTransition();
  const [edit, setEdit] = useState<{ id: string; text: string } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState<string | null>(null);
  const [recording, setRecording] = useState<{ seconds: number } | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const camera = useRef<HTMLInputElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const current = list.at(-1) ?? null;
  const currentSaved = current && !current.id.startsWith("tmp-") ? current : null;
  const noteText = edit && edit.id === current?.id ? edit.text : (current?.quickNote ?? "");
  const durations = stepDurations(
    list.map((s) => s.capturedAt),
    new Date(now),
  );
  const firstAt = list.find((s) => s.capturedAt)?.capturedAt;
  const elapsed = firstAt ? Math.round((now - Date.parse(firstAt)) / 60_000) : null;

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const isRecording = recording !== null;
  useEffect(() => {
    if (!isRecording) return;
    const timer = setInterval(
      () => setRecording((r) => (r ? { seconds: r.seconds + 1 } : r)),
      1000,
    );
    return () => clearInterval(timer);
  }, [isRecording]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end", behavior: "smooth" });
  }, [list.length]);

  async function saveNote(id: string, text: string) {
    const result = await saveAuditField({
      table: "field_audit_steps",
      id,
      field: "quick_note",
      value: text,
    });
    if (!result.ok) toast.error(result.message);
  }

  function onNoteChange(text: string) {
    if (!currentSaved) return;
    setEdit({ id: currentSaved.id, text });
    if (saveTimer.current) clearTimeout(saveTimer.current);
    const id = currentSaved.id;
    saveTimer.current = setTimeout(() => void saveNote(id, text), 900);
  }

  async function flushNote() {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = null;
    if (edit && currentSaved && edit.id === currentSaved.id) await saveNote(edit.id, edit.text);
  }

  function nextStep() {
    startTransition(async () => {
      await flushNote();
      apply({
        type: "add",
        step: {
          id: `tmp-${Date.now()}`,
          capturedAt: new Date().toISOString(),
          quickNote: null,
          tags: [],
          photoCount: 0,
          voiceCount: 0,
          transcript: null,
        },
      });
      setEdit(null);
      input.current?.focus();
      const result = await captureAuditStep({
        audit_id: auditId,
        quick_note: "",
        stage_id: stageId,
      });
      if (!result.ok) toast.error(result.message);
    });
  }

  function onTag(tag: StepTag) {
    if (!currentSaved) return;
    const id = currentSaved.id;
    startTransition(async () => {
      apply({ type: "tag", id, tag });
      const result = await toggleAuditStepTag({ id, tag });
      if (!result.ok) toast.error(result.message);
    });
  }

  async function onPhoto(files: FileList | null) {
    const file = files?.[0];
    if (camera.current) camera.current.value = "";
    if (!file || !currentSaved) return;
    const id = currentSaved.id;
    setBusy("Envoi de la photo…");
    const outcome = await uploadAuditFile(file, file.name || "photo.jpg", auditId, id);
    setBusy(null);
    if (!outcome.ok) {
      toast.error(`Photo : ${outcome.message}`);
      return;
    }
    toast.success("Photo ajoutée");
  }

  async function startRecording() {
    if (!currentSaved) return;
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      toast.error("L'enregistrement n'est pas possible sur ce navigateur.");
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      toast.error("Autorisez le micro pour enregistrer une note vocale.");
      return;
    }
    const { mime, ext } = recorderType();
    const chunks: Blob[] = [];
    const rec = new MediaRecorder(stream, { mimeType: mime });
    const id = currentSaved.id;
    rec.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    rec.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      void sendVoice(new Blob(chunks, { type: mime }), ext, id);
    };
    recorder.current = rec;
    rec.start();
    setRecording({ seconds: 0 });
  }

  function stopRecording() {
    recorder.current?.stop();
    recorder.current = null;
    setRecording(null);
  }

  async function sendVoice(blob: Blob, ext: string, stepId: string) {
    if (blob.size === 0) return;
    setBusy("Envoi de la note vocale…");
    const name = `note-vocale-${format(new Date(), "HH'h'mm")}.${ext}`;
    const outcome = await uploadAuditFile(blob, name, auditId, stepId);
    if (!outcome.ok) {
      setBusy(null);
      toast.error(`Note vocale : ${outcome.message}`);
      return;
    }
    setBusy("Transcription…");
    const transcribed = await transcribeAuditVoice(outcome.fileId);
    setBusy(null);
    if (transcribed.ok) toast.success("Note vocale ajoutée et transcrite");
    else toast.message(`Note vocale gardée, mais pas transcrite : ${transcribed.message}`);
  }

  const recordSeconds = recording?.seconds ?? 0;

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-bone">
      <header className="bg-forest px-4 pt-[calc(env(safe-area-inset-top,0px)+0.75rem)] pb-4 text-bone">
        <div className="mx-auto flex max-w-2xl items-start gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="flex items-center gap-2 text-sm text-bone/75">
              <span className="truncate">{subtitle}</span>
              {elapsed !== null ? (
                <span className="flex shrink-0 items-center gap-1.5 font-semibold text-fluo">
                  <span aria-hidden="true" className="size-2 rounded-full bg-fluo" />
                  {formatMinutes(elapsed)}
                </span>
              ) : null}
            </p>
            <h1 className="truncate font-display text-xl font-bold">{title}</h1>
          </div>
          <Link
            href={closeHref}
            onClick={() => void flushNote()}
            aria-label="Quitter le mode terrain"
            className="-mr-1 flex size-11 shrink-0 items-center justify-center rounded-full text-bone/80 hover:bg-white/10"
          >
            <X aria-hidden="true" className="size-6" />
          </Link>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-5">
        <ol className="mx-auto flex max-w-2xl flex-col">
          {list.length === 0 ? (
            <li className="rounded-(--radius-card) border border-dashed border-forest/40 bg-surface p-5 text-sm text-muted">
              Touchez <strong className="text-forest-deep">Première étape</strong> quand le
              processus commence. Ensuite, une étape = un geste : notez trois mots, une étiquette,
              une photo ou une note vocale, puis passez à la suivante.
            </li>
          ) : null}
          {list.map((step, index) => {
            const isCurrent = index === list.length - 1;
            const minutes = durations[index];
            return (
              <li key={step.id} className="flex gap-3">
                <div className="flex w-12 shrink-0 flex-col items-center">
                  <span
                    className={cn(
                      "text-xs tabular-nums",
                      isCurrent ? "font-semibold text-forest-deep" : "text-muted",
                    )}
                  >
                    {step.capturedAt ? format(new Date(step.capturedAt), "HH:mm") : "—"}
                  </span>
                  {!isCurrent ? (
                    <span aria-hidden="true" className="mt-1.5 w-0.5 flex-1 bg-line" />
                  ) : null}
                </div>
                <div
                  className={cn(
                    "mb-3 flex min-w-0 flex-1 flex-col gap-1.5 rounded-(--radius-card) bg-surface px-4 py-3",
                    isCurrent ? "border-2 border-forest" : "border border-line",
                  )}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0 font-semibold break-words">
                      {(isCurrent ? noteText : step.quickNote)?.trim() || (
                        <span className="font-normal text-muted">Étape {index + 1}</span>
                      )}
                    </span>
                    <span className="shrink-0 text-xs text-muted tabular-nums">
                      {isCurrent ? "en cours · " : ""}
                      {minutes !== null && minutes !== undefined ? formatMinutes(minutes) : ""}
                    </span>
                  </div>
                  {step.tags.length > 0 || step.photoCount > 0 || step.voiceCount > 0 ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {step.tags.map((tag) => (
                        <span
                          key={tag}
                          className="flex items-center gap-1.5 rounded-full bg-bone px-2.5 py-0.5 text-xs font-semibold text-forest-deep"
                        >
                          <span
                            aria-hidden="true"
                            className={cn(
                              "size-1.5 rounded-full",
                              TAG_DOT[tag as StepTag] ?? "bg-subtle",
                            )}
                          />
                          {tagLabel(tag)}
                        </span>
                      ))}
                      {step.photoCount > 0 ? (
                        <span className="flex items-center gap-1 px-1 text-xs text-muted">
                          <Camera aria-hidden="true" className="size-3.5" />
                          {step.photoCount}
                        </span>
                      ) : null}
                      {step.voiceCount > 0 ? (
                        <span className="flex items-center gap-1 px-1 text-xs text-muted">
                          <Mic aria-hidden="true" className="size-3.5" />
                          {step.voiceCount}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                  {step.transcript ? (
                    <p className="line-clamp-2 text-sm text-muted">« {step.transcript} »</p>
                  ) : null}
                </div>
              </li>
            );
          })}
          <div ref={end} />
        </ol>
      </div>

      <div className="border-t border-line bg-surface px-4 pt-3 pb-[calc(env(safe-area-inset-bottom,0px)+0.75rem)] shadow-[0_-8px_24px_rgb(7_40_32/0.08)]">
        <div className="mx-auto flex max-w-2xl flex-col gap-3">
          {current ? (
            <>
              <label className="sr-only" htmlFor="capture-note">
                Note de l&apos;étape en cours
              </label>
              <input
                ref={input}
                id="capture-note"
                value={noteText}
                onChange={(event) => onNoteChange(event.currentTarget.value)}
                onBlur={() => void flushNote()}
                disabled={!currentSaved}
                maxLength={1000}
                enterKeyHint="done"
                autoComplete="off"
                placeholder="Ce qui se passe, en trois mots"
                className="min-h-12 w-full rounded-(--radius-control) border border-line bg-bone px-4 text-base outline-none focus:border-forest"
              />
              <div
                className="flex flex-wrap gap-2"
                role="group"
                aria-label="Étiquettes de l'étape en cours"
              >
                {STEP_TAGS.map((tag) => {
                  const on = current.tags.includes(tag.key);
                  return (
                    <button
                      key={tag.key}
                      type="button"
                      aria-pressed={on}
                      disabled={!currentSaved}
                      onClick={() => onTag(tag.key)}
                      className={cn(
                        "flex min-h-10 items-center gap-1 rounded-full border px-3 text-sm font-semibold transition-[background-color,transform] duration-100 active:scale-95 disabled:opacity-50",
                        on
                          ? "border-forest bg-forest text-bone"
                          : "border-line bg-bone text-forest-deep",
                      )}
                    >
                      {on ? <Check aria-hidden="true" className="size-3.5" /> : null}
                      {tag.label}
                    </button>
                  );
                })}
              </div>
            </>
          ) : null}
          {busy ? (
            <p role="status" className="text-sm font-semibold text-forest-light">
              {busy}
            </p>
          ) : null}
          <div className="flex items-center gap-2.5">
            {current ? (
              <>
                <button
                  type="button"
                  aria-label="Prendre une photo pour l'étape en cours"
                  disabled={!currentSaved || busy !== null || recording !== null}
                  onClick={() => camera.current?.click()}
                  className="flex size-13 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-forest-deep active:scale-95 disabled:opacity-50"
                >
                  <Camera aria-hidden="true" className="size-5.5" />
                </button>
                <button
                  type="button"
                  aria-label={recording ? "Arrêter la note vocale" : "Enregistrer une note vocale"}
                  aria-pressed={recording !== null}
                  disabled={!currentSaved || (busy !== null && recording === null)}
                  onClick={() => (recording ? stopRecording() : void startRecording())}
                  className={cn(
                    "flex h-13 shrink-0 items-center justify-center gap-1.5 rounded-full border active:scale-95 disabled:opacity-50",
                    recording
                      ? "border-danger bg-danger px-4 text-white"
                      : "w-13 border-line bg-surface text-forest-deep",
                  )}
                >
                  {recording ? (
                    <>
                      <Square aria-hidden="true" className="size-4 fill-current" />
                      <span className="text-sm font-semibold tabular-nums">
                        {Math.floor(recordSeconds / 60)}:
                        {String(recordSeconds % 60).padStart(2, "0")}
                      </span>
                    </>
                  ) : (
                    <Mic aria-hidden="true" className="size-5.5" />
                  )}
                </button>
              </>
            ) : null}
            <button
              type="button"
              onClick={nextStep}
              disabled={recording !== null}
              className="min-h-13 flex-1 rounded-full bg-fluo px-5 font-display text-base font-bold text-forest-deep transition-transform duration-100 active:scale-[0.97] disabled:opacity-50"
            >
              {current ? "+ Étape suivante" : "Première étape"}
            </button>
          </div>
        </div>
      </div>
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => void onPhoto(event.currentTarget.files)}
      />
    </div>
  );
}
