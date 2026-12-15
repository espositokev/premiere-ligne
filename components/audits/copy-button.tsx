"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

/** Copie un texte (le dossier d'audit) pour le coller dans une conversation avec Claude. */
export function CopyButton({
  text,
  label = "Copier le dossier",
}: {
  text: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          toast.success("Dossier copié : collez-le dans votre conversation avec Claude");
          setTimeout(() => setCopied(false), 2500);
        } catch {
          toast.error("La copie a échoué : téléchargez le fichier à la place.");
        }
      }}
    >
      {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
      {copied ? "Copié" : label}
    </Button>
  );
}
