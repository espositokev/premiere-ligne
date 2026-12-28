"use server";

import { revalidatePath } from "next/cache";

import { audit } from "@/lib/audit";
import { addEvent, openDeal } from "@/lib/crm/open-deal";
import { guideOpen } from "@/lib/features";
import { requireSuperAdmin } from "@/lib/auth/current-user";
import { GUIDE_MAX_NEW_CONTACTS_PER_HOUR } from "@/lib/domain/guide-contacts";
import { formError, formSuccess, UNEXPECTED_ERROR, type FormState } from "@/lib/forms";
import { fr } from "@/lib/i18n/fr";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { fieldErrors, guideRequestSchema, uuidSchema } from "@/lib/validation/schemas";

export type GuideFormState = FormState & {
  /** Adresse du PDF, une fois le formulaire accepté. */
  downloadUrl?: string;
  /** Ce qui a été saisi, pour ne rien retaper en cas d'erreur. */
  values?: Record<string, string>;
};

/**
 * Formulaire public du guide. Le visiteur n'a pas de compte : la base lui est fermée (RLS), c'est
 * le serveur qui écrit, après validation, et seulement ces champs-là.
 */
export async function requestGuide(
  _prev: GuideFormState,
  formData: FormData,
): Promise<GuideFormState> {
  if (!guideOpen()) return formError(UNEXPECTED_ERROR);
  // Champ invisible : seuls les robots le remplissent. On répond comme à une erreur banale.
  if (formData.get("website")) return formError(UNEXPECTED_ERROR);

  const values = Object.fromEntries(
    ["first_name", "company", "email", "phone", "consent"].map((name) => [
      name,
      String(formData.get(name) ?? ""),
    ]),
  );
  const parsed = guideRequestSchema.safeParse({
    ...values,
    consent: formData.get("consent") ?? undefined,
  });
  if (!parsed.success) {
    return { ...formError("Vérifiez les champs indiqués.", fieldErrors(parsed.error)), values };
  }

  const { consent, ...contact } = parsed.data;
  const now = new Date();
  const service = createServiceClient();

  const { data: existing, error: readError } = await service
    .from("guide_contacts")
    .select("id, download_token")
    .eq("email", contact.email)
    .maybeSingle();
  if (readError) return failure("lecture", readError.message, values);

  if (existing) {
    // Déjà venu : on ne remplace pas ses coordonnées (n'importe qui peut taper son adresse), et on
    // n'enlève jamais un accord ; une case cochée l'ajoute.
    const { error } = await service
      .from("guide_contacts")
      .update({
        last_requested_at: now.toISOString(),
        ...(consent ? { consent_at: now.toISOString() } : {}),
      })
      .eq("id", existing.id);
    if (error) return failure("mise à jour", error.message, values);
    if (consent) await followGuideContact(service, existing.id);
    revalidatePath("/admin", "layout");
    return ready(existing.download_token);
  }

  const { count, error: countError } = await service
    .from("guide_contacts")
    .select("id", { count: "exact", head: true })
    .gte("created_at", new Date(now.getTime() - 3_600_000).toISOString());
  if (countError) return failure("comptage", countError.message, values);
  if ((count ?? 0) >= GUIDE_MAX_NEW_CONTACTS_PER_HOUR) {
    return { ...formError(fr.guide.tooMany), values };
  }

  const { data: created, error } = await service
    .from("guide_contacts")
    .insert({ ...contact, consent_at: consent ? now.toISOString() : null })
    .select("id, download_token")
    .single();
  if (error) return failure("enregistrement", error.message, values);
  if (consent) await followGuideContact(service, created.id);
  revalidatePath("/admin", "layout");
  return ready(created.download_token);
}

/**
 * Une personne qui accepte d'être rappelée arrive dans le portefeuille Formation, « à appeler ».
 * Une erreur ici ne prive pas le visiteur de son guide : le contact reste dans la liste.
 */
async function followGuideContact(service: ReturnType<typeof createServiceClient>, id: string) {
  const { data: contact } = await service
    .from("guide_contacts")
    .select("first_name, company, email, phone, deal_id")
    .eq("id", id)
    .maybeSingle();
  if (!contact || contact.deal_id) return;
  const deal = await openDeal(
    service,
    "formation",
    {
      name: contact.company,
      contact_name: contact.first_name,
      email: contact.email,
      phone: contact.phone,
    },
    "guide",
  );
  if ("error" in deal) {
    console.error("[guide] fiche commerciale", deal.error);
    return;
  }
  // La fiche peut exister déjà avec d'autres coordonnées : on note qui a demandé, sans rien écraser.
  await addEvent(
    service,
    deal.id,
    "note",
    `A demandé le guide sur le site : ${[contact.first_name, contact.email, contact.phone].filter(Boolean).join(", ")}`,
  );
  const { error } = await service.from("guide_contacts").update({ deal_id: deal.id }).eq("id", id);
  if (error) console.error("[guide] lien vers la fiche", error.message);
}

function ready(token: string): GuideFormState {
  return { ...formSuccess(fr.guide.readyTitle), downloadUrl: `/guide/telecharger/${token}` };
}

function failure(step: string, detail: string, values: Record<string, string>): GuideFormState {
  console.error(`[guide] ${step}`, detail);
  return { ...formError(UNEXPECTED_ERROR), values };
}

/** Le super admin note qu'il a rappelé un contact, ou revient en arrière. */
export async function setGuideContactCalled(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireSuperAdmin();
  const id = uuidSchema.safeParse(formData.get("id"));
  if (!id.success) return formError("Demande invalide.");
  const called = formData.get("called") === "1";
  const supabase = await createClient();
  const { error } = await supabase
    .from("guide_contacts")
    .update({ contacted_at: called ? new Date().toISOString() : null })
    .eq("id", id.data);
  if (error) {
    console.error("[guide] suivi", error.message);
    return formError(UNEXPECTED_ERROR);
  }
  revalidatePath("/admin/contacts");
  return formSuccess(called ? "Noté comme rappelé" : "Remis dans « À rappeler »");
}

/** Effacement définitif d'un contact (droit à l'effacement). */
export async function deleteGuideContact(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireSuperAdmin();
  const id = uuidSchema.safeParse(formData.get("id"));
  if (!id.success) return formError("Demande invalide.");
  const supabase = await createClient();
  const { data: deleted, error } = await supabase
    .from("guide_contacts")
    .delete()
    .eq("id", id.data)
    .select("deal_id")
    .maybeSingle();
  if (error) {
    console.error("[guide] suppression", error.message);
    return formError(UNEXPECTED_ERROR);
  }
  // Pas de nom ni d'email dans le journal : le contact doit vraiment disparaître.
  await audit({
    action: "guide_contact.deleted",
    actorUserId: user.id,
    targetType: "guide_contact",
    targetId: id.data,
  });
  revalidatePath("/admin/contacts");
  return formSuccess(
    deleted?.deal_id ? "Contact supprimé. Pensez aussi à sa fiche Formation." : "Contact supprimé",
  );
}
