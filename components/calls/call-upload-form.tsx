"use client";

import { Mic } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { prepareCallUpload, startCallAnalysis } from "@/app/actions/call-analyses";
import { Button } from "@/components/ui/button";
import { Field, FormFeedback } from "@/components/ui/form-controls";
import { Input } from "@/components/ui/input";
import { MAX_AUDIO_BYTES } from "@/lib/domain/call-analysis";
import { initialFormState, type FormState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/browser";

type Step = "idle" | "preparing" | "uploading" | "starting";

const STEP_LABELS: Record<Step, string> = {
  idle: "Analyser l'appel",
  preparing: "Préparation…",
  uploading: "Envoi du fichier…",
  starting: "Lancement de l'analyse…",
};

/**
 * Envoi d'un appel en deux temps : le serveur contrôle les droits et donne un lien d'envoi
 * signé, le navigateur envoie le fichier au stockage privé, puis l'analyse démarre.
 */
export function CallUploadForm({
  slug,
  memberId,
  repFirstName,
  today,
}: {
  slug: string;
  memberId: string;
  /** Prénom du commercial quand le manager envoie ; null quand le commercial envoie le sien. */
  repFirstName: string | null;
  today: string;
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("idle");
  const [state, setState] = useState<FormState>(initialFormState);
  const errors = state.fieldErrors ?? {};

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) {
      setState({
        status: "error",
        message: "Choisissez le fichier audio de l'appel.",
        fieldErrors: { file: "Champ obligatoire" },
      });
      return;
    }
    if (file.size > MAX_AUDIO_BYTES) {
      setState({
        status: "error",
        message: "Fichier trop lourd.",
        fieldErrors: { file: "100 Mo au maximum" },
      });
      return;
    }
    form.delete("file");
    form.set("slug", slug);
    form.set("member_id", memberId);
    form.set("mime_type", file.type || "audio/mpeg");
    form.set("size", String(file.size));

    setState(initialFormState);
    setStep("preparing");
    const prepared = await prepareCallUpload(form);
    if (!prepared.ok) {
      setState(prepared.state);
      setStep("idle");
      return;
    }

    setStep("uploading");
    const { error } = await createClient()
      .storage.from("appels")
      .uploadToSignedUrl(prepared.path, prepared.token, file, {
        contentType: file.type || "audio/mpeg",
      });
    if (error) {
      setState({
        status: "error",
        message: "L'envoi du fichier a échoué. Vérifiez votre connexion et réessayez.",
      });
      setStep("idle");
      return;
    }

    setStep("starting");
    const started = await startCallAnalysis(prepared.analysisId);
    if (started.status === "error") {
      setState(started);
      setStep("idle");
      return;
    }
    router.push(`/e/${slug}/appels/${prepared.analysisId}`);
  }

  const busy = step !== "idle";
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
      <Field
        label="Fichier audio"
        htmlFor="call-file"
        error={errors.file}
        hint="mp3, m4a, wav… jusqu'à 60 minutes et 100 Mo. Un enregistrement fait avec le téléphone convient."
      >
        <Input
          id="call-file"
          name="file"
          type="file"
          accept="audio/*,video/mp4"
          required
          disabled={busy}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date de l'appel" htmlFor="call-date" error={errors.call_date}>
          <Input
            id="call-date"
            name="call_date"
            type="date"
            defaultValue={today}
            max={today}
            required
            disabled={busy}
          />
        </Field>
        <Field
          label="Intitulé (facultatif)"
          htmlFor="call-title"
          error={errors.title}
          hint="Ex. « Rappel client VO »"
        >
          <Input id="call-title" name="title" maxLength={140} disabled={busy} />
        </Field>
      </div>
      <div className="rounded-(--radius-control) border border-line bg-bone p-4">
        <label className="flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            name="consent"
            required
            disabled={busy}
            className="mt-0.5 size-5 accent-forest"
          />
          <span>
            <span className="font-semibold">Le client a été informé de l&apos;enregistrement.</span>{" "}
            <span className="text-muted">
              Obligatoire : on n&apos;enregistre pas une conversation sans prévenir.
              {repFirstName
                ? ` ${repFirstName} sait aussi que ses appels peuvent être analysés pour sa formation.`
                : ""}
            </span>
          </span>
        </label>
        {errors.consent ? <p className="mt-2 text-sm text-danger">{errors.consent}</p> : null}
      </div>
      <FormFeedback state={state} />
      <div>
        <Button type="submit" disabled={busy}>
          <Mic aria-hidden="true" /> {STEP_LABELS[step]}
        </Button>
      </div>
    </form>
  );
}
