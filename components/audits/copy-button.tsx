"use client";

import { Check, Copy } from "lucide-react";
import { useState, type ComponentProps } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

/** Copie un texte (dossier d'audit, devis…) pour le coller ailleurs. */
export function CopyButton({
  text,
  label = "Copier le dossier",
  success = "Dossier copié : collez-le dans votre conversation avec Claude",
  variant,
  failure = "La copie a échoué : téléchargez le fichier à la place.",
}: {
  text: string;
  label?: string;
  success?: string;
  failure?: string;
  variant?: ComponentProps<typeof Button>["variant"];
}) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant={variant}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          toast.success(success);
          setTimeout(() => setCopied(false), 2500);
        } catch {
          toast.error(failure);
        }
      }}
    >
      {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      {copied ? "Copié" : label}
    </Button>
  );
}
