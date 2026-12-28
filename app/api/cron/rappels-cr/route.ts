import { timingSafeEqual } from "node:crypto";

import { NextResponse, type NextRequest } from "next/server";

import { now as currentTime } from "@/lib/clock";
import { sendEmail } from "@/lib/email/send";
import { reportReminderEmail } from "@/lib/email/templates";
import {
  daysSinceEnd,
  formatShortDay,
  reminderDue,
  REPORT_REMINDER_DELAY_MS,
} from "@/lib/domain/coaching";
import { deleteCallAudio } from "@/lib/calls/process";
import { AUDIO_RETENTION_DAYS } from "@/lib/domain/call-analysis";
import { guideContactsPurgeLimit } from "@/lib/domain/guide-contacts";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

function authorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(request.headers.get("authorization") ?? "");
  return expected.length === received.length && timingSafeEqual(expected, received);
}

/**
 * Rappel des comptes rendus à rédiger (§6.5) : appelé chaque matin par Vercel Cron.
 * Un email par coach, listant ses coachings terminés depuis plus de 48 h et non clôturés,
 * au plus une fois par semaine pour un même coaching.
 */
export async function GET(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });

  const now = currentTime();
  const appUrl = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const service = createServiceClient();
  const { data, error } = await service
    .from("coachings")
    .select(
      `id, organization_id, coach_user_id, scheduled_at, duration_minutes, status, reminder_sent_at,
       subject:memberships!coachings_subject_membership_id_organization_id_fkey(profiles(first_name, last_name)),
       coach:profiles!coachings_coach_user_id_fkey(first_name, email),
       organizations(slug, status)`,
    )
    .eq("status", "planifie")
    .lt("scheduled_at", new Date(now.getTime() - REPORT_REMINDER_DELAY_MS).toISOString())
    .limit(1000);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  type Row = {
    id: string;
    organization_id: string;
    coach_user_id: string;
    scheduled_at: string;
    duration_minutes: number;
    status: "planifie";
    reminder_sent_at: string | null;
    subject: { profiles: { first_name: string; last_name: string } | null } | null;
    coach: { first_name: string; email: string } | null;
    organizations: { slug: string; status: string } | null;
  };
  const due = ((data ?? []) as unknown as Row[]).filter(
    (c) =>
      c.organizations?.status === "actif" &&
      c.coach &&
      reminderDue(
        {
          status: c.status,
          scheduledAt: c.scheduled_at,
          durationMinutes: c.duration_minutes,
          reminderSentAt: c.reminder_sent_at,
        },
        now,
      ),
  );

  const byCoach = new Map<string, Row[]>();
  for (const c of due) byCoach.set(c.coach_user_id, [...(byCoach.get(c.coach_user_id) ?? []), c]);

  let sent = 0;
  for (const items of byCoach.values()) {
    const coach = items[0]?.coach;
    if (!coach) continue;
    const email = reportReminderEmail({
      firstName: coach.first_name,
      items: items.map((c) => ({
        repName: c.subject?.profiles
          ? `${c.subject.profiles.first_name} ${c.subject.profiles.last_name}`
          : "Commercial",
        when: formatShortDay(c.scheduled_at),
        days: daysSinceEnd(
          { scheduledAt: c.scheduled_at, durationMinutes: c.duration_minutes },
          now,
        ),
        link: `${appUrl}/e/${c.organizations?.slug}/coachings/${c.id}`,
      })),
    });
    const result = await sendEmail({
      to: coach.email,
      ...email,
      template: "coaching.rappel_cr",
      organizationId: items[0]?.organization_id ?? null,
    });
    if (result.ok) {
      sent += 1;
      await service
        .from("coachings")
        .update({ reminder_sent_at: now.toISOString() })
        .in(
          "id",
          items.map((c) => c.id),
        );
    }
  }

  const purged = await purgeOldCallAudio(service, now);
  const contactsPurged = await purgeOldGuideContacts(service, now);
  return NextResponse.json({
    coachings: due.length,
    emails: sent,
    audiosSupprimes: purged,
    contactsSupprimes: contactsPurged,
  });
}

/** Supprime les fichiers audio d'appels de plus de 30 jours (RGPD, DECISIONS.md). */
async function purgeOldCallAudio(
  service: ReturnType<typeof createServiceClient>,
  now: Date,
): Promise<number> {
  const limit = new Date(now.getTime() - AUDIO_RETENTION_DAYS * 24 * 3600 * 1000).toISOString();
  const { data } = await service
    .from("call_analyses")
    .select("id, audio_path")
    .not("audio_path", "is", null)
    .lt("created_at", limit)
    .limit(200);
  for (const row of data ?? []) await deleteCallAudio(row.id, row.audio_path);
  return data?.length ?? 0;
}

/** Supprime les contacts du guide sans échange depuis 3 ans (RGPD, DECISIONS.md). */
async function purgeOldGuideContacts(
  service: ReturnType<typeof createServiceClient>,
  now: Date,
): Promise<number> {
  const limit = guideContactsPurgeLimit(now).toISOString();
  await purgeLostDeals(service, limit);
  const { data, error } = await service
    .from("guide_contacts")
    .delete()
    .lt("last_requested_at", limit)
    .or(`contacted_at.is.null,contacted_at.lt.${limit}`)
    .select("id");
  if (error) console.error("[guide] purge des contacts", error.message);
  return data?.length ?? 0;
}

/** Un prospect perdu depuis 3 ans n'a plus à être conservé, ni l'entreprise restée sans dossier. */
async function purgeLostDeals(service: ReturnType<typeof createServiceClient>, limit: string) {
  const { data, error } = await service
    .from("crm_deals")
    .delete()
    .eq("status", "perdu")
    .lt("closed_at", limit)
    .select("company_id");
  if (error) {
    console.error("[crm] purge des dossiers perdus", error.message);
    return;
  }
  for (const companyId of new Set((data ?? []).map((d) => d.company_id))) {
    const { count, error: countError } = await service
      .from("crm_deals")
      .select("id", { count: "exact", head: true })
      .eq("company_id", companyId);
    if (!countError && count === 0) {
      await service.from("crm_companies").delete().eq("id", companyId);
    }
  }
}
