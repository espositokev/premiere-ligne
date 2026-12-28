"use client";

import { pasteDeals } from "@/app/actions/crm";
import { ActionForm } from "@/components/crm/action-form";
import { ChoiceInput } from "@/components/crm/choice-input";
import { Field } from "@/components/ui/form-controls";
import { Textarea } from "@/components/ui/input";
import type { PortfolioKey } from "@/lib/domain/crm";

export function PasteForm({ portfolio, sectors }: { portfolio: PortfolioKey; sectors: string[] }) {
  return (
    <ActionForm
      action={pasteDeals}
      hidden={{ portfolio }}
      submitLabel="Ajouter la liste"
      pendingLabel="Ajout…"
      submitVariant="primary"
    >
      {(errors) => (
        <>
          <Field
            label="Domaine d'activité (facultatif)"
            htmlFor="crm-list-sector"
            error={errors.sector}
            hint="Le même pour toute la liste, par exemple Paysagistes."
          >
            <ChoiceInput id="crm-list-sector" name="sector" maxLength={120} choices={sectors} />
          </Field>
          <Field
            label="Votre liste"
            htmlFor="crm-list"
            error={errors.list}
            hint="Entreprise ; personne à contacter ; ville ; téléphone ; email. Seul le nom de l'entreprise est obligatoire."
          >
            <Textarea
              id="crm-list"
              name="list"
              rows={10}
              required
              placeholder={"Garage du Chay ; Paul Morel ; Royan ; 05 46 00 00 00\nMenuiserie Océan"}
            />
          </Field>
        </>
      )}
    </ActionForm>
  );
}
