import { CalendarPlus, ClipboardCheck, Mic, Settings2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { startEvaluation } from "@/app/actions/evaluations";
import { ActionPlan } from "@/components/actions/action-plan";
import { CallAnalysisList } from "@/components/calls/call-analysis-list";
import { CoachingList } from "@/components/coaching/coaching-list";
import { SessionList } from "@/components/dojo/session-list";
import { EvaluationHistory } from "@/components/evaluation/evaluation-history";
import { ManagerNotes } from "@/components/evaluation/manager-notes";
import { MemberProgress } from "@/components/evaluation/member-progress";
import { HeroStat, StatStrip } from "@/components/dashboard/hero-stat";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/form-controls";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { TabsNav } from "@/components/ui/tabs-nav";
import { requireCoach } from "@/lib/auth/require-org";
import { now as currentTime } from "@/lib/clock";
import { listActions } from "@/lib/data/actions";
import { loadAiOverview } from "@/lib/data/ai-usage";
import { listCallAnalyses } from "@/lib/data/call-analyses";
import { listCoachings } from "@/lib/data/coachings";
import { listDojoSessions } from "@/lib/data/dojo-sessions";
import { canManageMember, listManagerNotes, loadMemberProfile } from "@/lib/data/evaluations";
import { formatDate, formatShortDate, loadProgress, skillGroups } from "@/lib/data/progress";
import { countOverdue } from "@/lib/domain/actions";
import { formatShortDay, groupCoachings, todayInZone } from "@/lib/domain/coaching";
import { activeSkillsOf, masteryChange } from "@/lib/domain/evaluation";
import { canAdministerOrg } from "@/lib/domain/roles";

export const metadata: Metadata = { title: "Fiche commercial" };

const TABS = ["matrice", "plan", "coachings", "appels", "historique", "notes"] as const;
type Tab = (typeof TABS)[number];

function seniority(hiredAt: string | null) {
  if (!hiredAt) return null;
  const months = Math.max(
    0,
    Math.floor(
      (Date.parse(new Date().toISOString().slice(0, 10)) - Date.parse(hiredAt)) /
        (30.44 * 86_400_000),
    ),
  );
  if (months < 1) return "Arrivé ce mois-ci";
  if (months < 12) return `${months} mois d'ancienneté`;
  const years = Math.floor(months / 12);
  return `${years} an${years > 1 ? "s" : ""} d'ancienneté`;
}

/** Fiche commercial, vue manager (§4.6). */
export default async function MemberPage({
  params,
  searchParams,
}: PageProps<"/e/[slug]/equipe/[memberId]">) {
  const { slug, memberId } = await params;
  const { vue } = await searchParams;
  const tab: Tab = TABS.includes(vue as Tab) ? (vue as Tab) : "matrice";
  const context = await requireCoach(slug);
  const orgId = context.organization.id;

  const member = await loadMemberProfile(orgId, memberId);
  if (!member || member.role !== "sales_rep" || !(await canManageMember(memberId))) notFound();

  const [progress, notes, coachings, sessions, actions, calls, aiOverview] = await Promise.all([
    loadProgress(orgId, memberId),
    tab === "notes" ? listManagerNotes(memberId) : Promise.resolve([]),
    listCoachings(orgId, { memberId }),
    tab === "coachings" ? listDojoSessions(orgId, { memberId }) : Promise.resolve([]),
    listActions(orgId, { memberId }),
    tab === "appels" ? listCallAnalyses(memberId) : Promise.resolve([]),
    tab === "appels" ? loadAiOverview(orgId) : Promise.resolve(null),
  ]);
  const now = currentTime();
  const today = todayInZone(now);
  const overdueActions = countOverdue(actions, today);
  const openActions = actions.filter(
    (a) => a.status === "a_faire" || a.status === "en_cours",
  ).length;
  const coachingGroups = groupCoachings(coachings, now);
  const lastCoaching = coachingGroups.closed[0];
  const nextCoaching = coachingGroups.upcoming[0];
  const admin = canAdministerOrg(context.role);
  const base = `/e/${slug}/equipe/${memberId}`;
  const total = activeSkillsOf(progress.tree).length;
  const masteryDelta = masteryChange(progress.mastery, progress.previousMastery);
  const masteryCard =
    masteryDelta && progress.previousEvaluatedAt
      ? { ...masteryDelta, since: `depuis le ${formatShortDate(progress.previousEvaluatedAt)}` }
      : null;
  const unrated = activeSkillsOf(progress.tree).filter((s) => !progress.latest.has(s.id)).length;

  const subtitle = [
    member.jobTitle,
    member.teamName,
    member.managerNames.join(", ") || null,
    seniority(member.hiredAt),
  ]
    .filter(Boolean)
    .join(" · ");

  const action = progress.hasFramework ? (
    <div className="flex flex-col gap-2 sm:flex-row">
      <Button asChild variant="outline" className="w-full sm:w-auto">
        <Link href={`/e/${slug}/coachings/nouveau?commercial=${memberId}`}>
          <CalendarPlus aria-hidden="true" /> Planifier un coaching
        </Link>
      </Button>
      <form action={startEvaluation}>
        <input type="hidden" name="slug" value={slug} />
        <input type="hidden" name="member_id" value={memberId} />
        <input type="hidden" name="kind" value="manager" />
        <SubmitButton pendingLabel="Ouverture…" className="w-full sm:w-auto">
          <ClipboardCheck aria-hidden="true" />
          {progress.managerDraft ? "Reprendre l'évaluation" : "Nouvelle évaluation"}
        </SubmitButton>
      </form>
    </div>
  ) : null;

  return (
    <>
      <p className="mb-2 text-sm">
        <Link
          href={`/e/${slug}/equipe`}
          className="font-semibold text-forest-light hover:text-forest-deep"
        >
          ← {admin ? "Commerciaux" : "Mon équipe"}
        </Link>
      </p>
      <PageHeader
        title={`${member.firstName} ${member.lastName}`}
        description={subtitle || member.email}
        action={action}
      />

      {!progress.hasFramework ? (
        <EmptyState
          icon={Settings2}
          title="Pas encore de matrice de compétences"
          text="L'évaluation sera possible dès que la matrice de l'entreprise sera en place."
        />
      ) : (
        <>
          <div className="flex flex-col gap-3">
            <HeroStat
              label="Maîtrise"
              value={progress.mastery === null ? "–" : `${progress.mastery} %`}
              share={progress.mastery}
              change={masteryCard}
            >
              {unrated
                ? `Sous-compétences notées 3 ou 4 sur 4. ${unrated} non évaluée${unrated > 1 ? "s" : ""} sur ${total}.`
                : "Sous-compétences notées 3 ou 4 sur 4."}
            </HeroStat>
            <StatStrip
              items={[
                {
                  label: "dernière évaluation",
                  value: progress.lastEvaluatedAt
                    ? formatShortDate(progress.lastEvaluatedAt)
                    : "Aucune",
                },
                {
                  label: nextCoaching
                    ? `prochain coaching : ${formatShortDay(nextCoaching.scheduledAt)}`
                    : "dernier coaching",
                  value: lastCoaching ? formatShortDay(lastCoaching.scheduledAt) : "Aucun",
                },
                {
                  label: `actions en retard, sur ${openActions}`,
                  value: overdueActions,
                  alert: overdueActions > 0,
                },
              ]}
            />
          </div>

          <div className="mt-6">
            <TabsNav
              label="Sections de la fiche"
              current={tab}
              tabs={[
                { key: "matrice", label: "Matrice", href: base },
                {
                  key: "plan",
                  label: `Plan de progrès${overdueActions ? ` (${overdueActions} en retard)` : ""}`,
                  href: `${base}?vue=plan`,
                },
                { key: "coachings", label: "Coachings", href: `${base}?vue=coachings` },
                { key: "appels", label: "Appels", href: `${base}?vue=appels` },
                { key: "historique", label: "Historique", href: `${base}?vue=historique` },
                { key: "notes", label: "Notes privées", href: `${base}?vue=notes` },
              ]}
            />
          </div>

          {tab === "matrice" ? (
            <MemberProgress
              tree={progress.tree}
              radar={progress.radar}
              latest={progress.latest}
              self={progress.self}
              observed={progress.observed}
            />
          ) : null}
          {tab === "plan" ? (
            <ActionPlan
              actions={actions}
              today={today}
              slug={slug}
              organizationId={orgId}
              memberId={memberId}
              skillGroups={skillGroups(progress.tree)}
              self={false}
              canManage
            />
          ) : null}
          {tab === "coachings" ? (
            <div className="flex flex-col gap-8">
              <section>
                <h2 className="mb-3 text-lg font-semibold">Coachings</h2>
                {coachings.length ? (
                  <CoachingList
                    coachings={[
                      ...coachingGroups.toWrite,
                      ...coachingGroups.upcoming,
                      ...coachingGroups.closed,
                    ]}
                    now={now}
                    hrefFor={(c) => `/e/${slug}/coachings/${c.id}`}
                    showRep={false}
                    showCoach
                  />
                ) : (
                  <p className="text-muted">Aucun coaching pour l&apos;instant.</p>
                )}
              </section>
              <section>
                <h2 className="mb-3 text-lg font-semibold">Séances de Dojo</h2>
                {sessions.length ? (
                  <SessionList
                    sessions={sessions}
                    showDojo
                    dojoHref={(s) => `/e/${slug}/dojos/${s.dojoId}`}
                  />
                ) : (
                  <p className="text-muted">Aucune séance de Dojo notée.</p>
                )}
              </section>
            </div>
          ) : null}
          {tab === "appels" ? (
            <section className="flex flex-col gap-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted">
                  Un appel enregistré, envoyé par vous ou par le commercial : l&apos;IA prépare un
                  bilan, il donne son regard, vous décidez ensemble au débrief.
                </p>
                {aiOverview?.plan === "pack_ia" ? (
                  <Button asChild className="w-full shrink-0 sm:w-auto">
                    <Link href={`${base}/appels/nouveau`}>
                      <Mic aria-hidden="true" /> Analyser un appel
                    </Link>
                  </Button>
                ) : null}
              </div>
              {aiOverview?.plan !== "pack_ia" ? (
                <EmptyState
                  icon={Mic}
                  title="L'analyse d'appels fait partie du Pack IA"
                  text="Contactez Première Ligne pour l'activer sur votre espace."
                />
              ) : calls.length ? (
                <CallAnalysisList analyses={calls} hrefFor={(a) => `/e/${slug}/appels/${a.id}`} />
              ) : (
                <p className="text-muted">Aucun appel analysé pour l&apos;instant.</p>
              )}
            </section>
          ) : null}
          {tab === "historique" ? (
            <EvaluationHistory
              evaluations={progress.evaluations}
              hrefFor={(e) => `${base}/evaluations/${e.id}`}
            />
          ) : null}
          {tab === "notes" ? (
            <ManagerNotes
              slug={slug}
              organizationId={orgId}
              memberId={memberId}
              notes={notes.map((n) => ({
                id: n.id,
                body: n.body,
                authorName: n.authorName,
                date: formatDate(n.createdAt),
                canDelete: admin || n.authorUserId === context.user.id,
              }))}
            />
          ) : null}
        </>
      )}

      {admin ? (
        <p className="mt-10 text-sm">
          <Button asChild variant="ghost" size="sm">
            <Link href={`/e/${slug}/parametres/utilisateurs/${memberId}`}>Modifier le compte</Link>
          </Button>
        </p>
      ) : null}
    </>
  );
}
