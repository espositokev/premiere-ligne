import { ClipboardPen, Mic, Settings2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { startEvaluation } from "@/app/actions/evaluations";
import { CallAnalysisList } from "@/components/calls/call-analysis-list";
import { EvaluationHistory } from "@/components/evaluation/evaluation-history";
import { MemberProgress } from "@/components/evaluation/member-progress";
import { HeroStat, StatStrip } from "@/components/dashboard/hero-stat";
import { SinceLastVisit } from "@/components/dashboard/since-last-visit";
import { RepTodo, type TodoItem } from "@/components/evaluation/rep-todo";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/form-controls";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { TabsNav } from "@/components/ui/tabs-nav";
import { getOrgContext } from "@/lib/auth/org-context";
import { now as currentTime } from "@/lib/clock";
import { listActions } from "@/lib/data/actions";
import { loadAiOverview } from "@/lib/data/ai-usage";
import { listCallAnalyses } from "@/lib/data/call-analyses";
import { listCoachings } from "@/lib/data/coachings";
import { formatShortDate, loadProgress } from "@/lib/data/progress";
import { getOrgSettings } from "@/lib/data/settings";
import { countOverdue, isDueSoon, reportsToRead } from "@/lib/domain/actions";
import { formatShortDay, formatWhen, groupCoachings, todayInZone } from "@/lib/domain/coaching";
import { activeSkillsOf, masteryChange } from "@/lib/domain/evaluation";

export const metadata: Metadata = { title: "Ma progression" };

/** Espace du commercial (§4.9) : sa matrice, son radar, ses évaluations. Tutoiement (§10.1). */
export default async function MyProgressPage({ params, searchParams }: PageProps<"/e/[slug]/moi">) {
  const { slug } = await params;
  const { vue } = await searchParams;
  const context = await getOrgContext(slug);
  if (context.role !== "sales_rep" || !context.membershipId) redirect(`/e/${slug}`);
  const tab = vue === "historique" ? "historique" : vue === "appels" ? "appels" : "matrice";

  const [progress, coachings, actions, settings, calls, aiOverview] = await Promise.all([
    loadProgress(context.organization.id, context.membershipId),
    listCoachings(context.organization.id, { memberId: context.membershipId }),
    listActions(context.organization.id, { memberId: context.membershipId }),
    getOrgSettings(context.organization.id),
    listCallAnalyses(context.membershipId),
    loadAiOverview(context.organization.id),
  ]);
  const packIa = aiOverview.plan === "pack_ia";
  const toDebrief = calls.filter((c) => c.status === "a_valider");
  const now = currentTime();
  const today = todayInZone(now);
  const nextCoaching = groupCoachings(coachings, now).upcoming[0];
  const overdue = countOverdue(actions, today);
  const dueSoon = actions.filter((a) => isDueSoon(a, today)).length;
  const todo: TodoItem[] = [
    ...reportsToRead(coachings, now)
      .slice(0, 2)
      .map((c) => ({
        icon: "report" as const,
        title: "Nouveau compte rendu à lire",
        text: `Coaching du ${formatShortDay(c.scheduledAt)} avec ${c.coachName}`,
        href: `/e/${slug}/coachings/${c.id}`,
      })),
    ...(overdue
      ? [
          {
            icon: "late" as const,
            title: `${overdue} action${overdue > 1 ? "s" : ""} en retard`,
            text: "Fais le point sur ton plan de progrès",
            href: `/e/${slug}/moi/plan`,
            urgent: true,
          },
        ]
      : dueSoon
        ? [
            {
              icon: "late" as const,
              title: `${dueSoon} action${dueSoon > 1 ? "s" : ""} à faire cette semaine`,
              text: "Ton plan de progrès",
              href: `/e/${slug}/moi/plan`,
            },
          ]
        : []),
    ...toDebrief.slice(0, 2).map((c) => ({
      icon: "call" as const,
      title: "Bilan d'appel à débriefer",
      text: c.title ?? "Donne ton regard sur les notes avant le débrief",
      href: `/e/${slug}/appels/${c.id}`,
    })),
    ...(nextCoaching
      ? [
          {
            icon: "coaching" as const,
            title: "Prochain coaching",
            text: `${formatWhen(nextCoaching.scheduledAt)} avec ${nextCoaching.coachName}`,
            href: `/e/${slug}/coachings/${nextCoaching.id}`,
          },
        ]
      : []),
    ...(progress.selfDraft
      ? [
          {
            icon: "self" as const,
            title: "Termine ton auto-évaluation",
            text: "Tu l'as commencée, il ne reste que quelques notes",
            href: `/e/${slug}/moi/evaluations/${progress.selfDraft.id}`,
          },
        ]
      : []),
  ];
  const total = activeSkillsOf(progress.tree).length;
  const masteryDelta = masteryChange(progress.mastery, progress.previousMastery);
  const masteryCard =
    masteryDelta && progress.previousEvaluatedAt
      ? { ...masteryDelta, since: `depuis le ${formatShortDate(progress.previousEvaluatedAt)}` }
      : null;
  const base = `/e/${slug}/moi`;

  return (
    <>
      <PageHeader
        title={`Ta progression, ${context.user.firstName}`}
        description={context.organization.name}
        action={
          progress.hasFramework && settings.allowSelfEvaluation ? (
            <form action={startEvaluation}>
              <input type="hidden" name="slug" value={slug} />
              <input type="hidden" name="member_id" value={context.membershipId} />
              <input type="hidden" name="kind" value="self" />
              <SubmitButton
                variant="secondary"
                pendingLabel="Ouverture…"
                className="w-full sm:w-auto"
              >
                <ClipboardPen aria-hidden="true" />
                {progress.selfDraft ? "Reprendre mon auto-évaluation" : "Faire mon auto-évaluation"}
              </SubmitButton>
            </form>
          ) : undefined
        }
      />

      <RepTodo items={todo} />

      {!progress.hasFramework ? (
        <EmptyState
          icon={Settings2}
          title="Ta matrice de compétences arrive bientôt"
          text="Dès qu'elle sera en place, tu verras ici ta progression."
        />
      ) : (
        <>
          <div className="flex flex-col gap-3">
            {progress.mastery !== null && context.membershipId ? (
              <SinceLastVisit
                storageKey={`pl-maitrise:${context.membershipId}`}
                mastery={progress.mastery}
              />
            ) : null}
            <HeroStat
              label="Ta maîtrise"
              value={progress.mastery === null ? "–" : `${progress.mastery} %`}
              share={progress.mastery}
              change={masteryCard}
            >
              Tes sous-compétences notées 3 ou 4 sur 4 : {progress.latest.size} évaluées sur {total}
              .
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
                  label: "auto-évaluation",
                  value: progress.self.size > 0 ? "Faite" : "À faire",
                },
              ]}
            />
          </div>
          <div className="mt-6">
            <TabsNav
              label="Sections"
              current={tab}
              tabs={[
                { key: "matrice", label: "Ma matrice", href: base },
                { key: "historique", label: "Historique", href: `${base}?vue=historique` },
                ...(calls.length || packIa
                  ? [{ key: "appels", label: "Mes appels", href: `${base}?vue=appels` }]
                  : []),
              ]}
            />
          </div>
          {tab === "matrice" ? (
            progress.latest.size === 0 && progress.self.size === 0 ? (
              <>
                <p className="mb-6 rounded-(--radius-card) bg-fluo/40 px-4 py-3 text-sm">
                  Ton manager ne t&apos;a pas encore évalué. Tu peux commencer par ton
                  auto-évaluation : c&apos;est une bonne base pour en parler ensemble.
                </p>
                <MemberProgress
                  tree={progress.tree}
                  radar={progress.radar}
                  latest={progress.latest}
                  self={progress.self}
                  selfVoice
                />
              </>
            ) : (
              <MemberProgress
                tree={progress.tree}
                radar={progress.radar}
                latest={progress.latest}
                self={progress.self}
                selfVoice
              />
            )
          ) : tab === "appels" ? (
            <section className="flex flex-col gap-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted">
                  Envoie un appel enregistré : l&apos;IA prépare un bilan, tu donnes ton regard,
                  puis vous en parlez avec ton manager.
                </p>
                {packIa ? (
                  <Button asChild className="w-full shrink-0 sm:w-auto">
                    <Link href={`${base}/appels/nouveau`}>
                      <Mic aria-hidden="true" /> Envoyer un appel
                    </Link>
                  </Button>
                ) : null}
              </div>
              {calls.length ? (
                <CallAnalysisList analyses={calls} hrefFor={(a) => `/e/${slug}/appels/${a.id}`} />
              ) : (
                <p className="text-muted">Aucun appel pour l&apos;instant.</p>
              )}
            </section>
          ) : (
            <EvaluationHistory
              self
              evaluations={progress.evaluations}
              hrefFor={(e) => `${base}/evaluations/${e.id}`}
            />
          )}
        </>
      )}
    </>
  );
}
