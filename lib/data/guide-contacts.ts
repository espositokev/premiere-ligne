import "server-only";

import { requireSuperAdmin } from "@/lib/auth/current-user";
import type { GuideContact } from "@/lib/domain/guide-contacts";
import { createClient } from "@/lib/supabase/server";

/** Tous les contacts laissés pour recevoir le guide (super admin). */
export async function listGuideContacts(): Promise<GuideContact[]> {
  await requireSuperAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("guide_contacts")
    .select(
      "id, first_name, company, email, phone, consent_at, last_requested_at, downloaded_at, contacted_at, deal_id",
    )
    .order("last_requested_at", { ascending: false })
    .limit(1000);
  if (error) throw new Error(error.message);
  return (data ?? []).map((c) => ({
    id: c.id,
    firstName: c.first_name,
    company: c.company,
    email: c.email,
    phone: c.phone,
    consent: c.consent_at !== null,
    requestedAt: c.last_requested_at,
    downloaded: c.downloaded_at !== null,
    contactedAt: c.contacted_at,
    dealId: c.deal_id,
  }));
}
