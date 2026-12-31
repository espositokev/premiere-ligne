import { ClipboardList, Phone, PhoneCall } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { deleteCrmItem } from "@/app/actions/crm";
import { DeleteButton } from "@/components/crm/action-form";
import { DeleteDealButton, LinkAuditForm, OtherPortfolioForm } from "@/components/crm/deal-extras";
import { CompanyPanel, DetailsPanel, NextActionPanel } from "@/components/crm/info-panels";
import { Checklists } from "@/components/crm/checklists";
import { NoteForm } from "@/components/crm/note-form";
import { OptionsPanel } from "@/components/crm/options-panel";
import { PortfolioDot } from "@/components/crm/portfolio-dot";
import { QuotePanel } from "@/components/crm/quote-panel";
import { SalesScript } from "@/components/crm/sales-script";
import { SendMockup } from "@/components/crm/send-mockup";
import { StageControl } from "@/components/crm/stage-control";
import { TaskList } from "@/components/crm/task-list";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page";
import { requireSuperAdmin } from "@/lib/auth/current-user";
import { now } from "@/lib/clock";
import { getDeal, getScript, listFieldChoices, listSectors } from "@/lib/data/crm";
import {
  dueLabel,
  formatDay,
  mockupMessage,
  parisDay,
  PORTFOLIO_KEYS,
  PORTFOLIOS,
  quoteLines,
  quoteText,
  safeUrl,
  stageIndex,
  stageLabel,
} from "@/lib/domain/crm";
import { formatPhone, isMobile, phonesIn } from "@/lib/domain/phone";
import { telHref } from "@/lib/domain/guide-contacts";
import { scriptForDeal, scriptMessage, scriptValues, spokenTime } from "@/lib/domain/sales-script";
import { cn } from "@/lib/utils";
import { uuidSchema } from "@/lib/validation/schemas";

export const metadata: Metadata = { title: "Fiche" };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export default async function DealPage({ params, searchParams }: PageProps<"/admin/fiches/[id]">) {
  const user = await requireSuperAdmin();
  const [{ id }, { deja }] = await Promise.all([params, searchParams]);
  if (!uuidSchema.safeParse(id).success) notFound();
  const [deal, sectors, choices] = await Promise.all([
    getDeal(id),
    listSectors(),
    listFieldChoices(),
  ]);
  if (!deal) notFound();
  const source = await getScript(deal.portfolio);

  const today = parisDay(now());
  const p = PORTFOLIOS[deal.portfolio];
  const c = deal.company;
  const date = (iso: string) => formatDay(parisDay(new Date(iso)), today);
  const auditPaid = deal.quotes.some((q) => q.status === "accepte" && /audit/i.test(q.label));
  const lines = quoteLines(deal.portfolio, deal.options, auditPaid);
  const missing = [
    c.contactName ? null : "le contact",
    c.email ? null : "l'email",
    c.address ? null : "l'adresse",
  ].filter((v): v is string => v !== null);
  const otherPortfolios = PORTFOLIO_KEYS.filter(
    (k) => k !== deal.portfolio && !deal.siblings.some((s) => s.portfolio === k),
  );
  const signed =
    deal.portfolio === "formation" &&
    (deal.status === "client" ||
      stageIndex("formation", deal.stage) >= stageIndex("formation", "client"));
  // Le portable donné au premier appel passe avant celui de la fiche ; un fixe ne reçoit pas de SMS.
  const given = deal.checks.envoi?.answer ?? "";
  const mobile = [
    ...phonesIn(given),
    c.phone ?? "",
    ...phonesIn(JSON.stringify(deal.details)),
  ].find(isMobile);
  const mockup =
    deal.portfolio === "sites" &&
    deal.status === "en_cours" &&
    (deal.stage === "a_appeler" || deal.stage === "maquette")
      ? { url: safeUrl(deal.details.maquette), sent: deal.stage === "maquette" }
      : null;
  // Aide au discours tant que la vente n'est pas faite.
  const values = scriptValues({
    contact: c.contactName,
    company: c.name,
    reviews: deal.details.avis_google,
    rating: deal.details.note_google,
    callback: deal.details.heure_rappel,
    mockupUrl: mockup?.url ?? null,
  });
  const script =
    source && mockup
      ? scriptForDeal(source, {
          phrase3: deal.details.phrase_3,
          phrase4: deal.details.phrase_4,
          version2: deal.details.version_2,
          hasVersion2: Boolean(deal.details.version_2),
        })
      : null;
  const currentSite = deal.details.site_actuel ?? "";
  const scriptSms = script ? scriptMessage(script.sections, values) : null;
  const late = deal.nextOn !== null && deal.nextOn < today;

  return (
    <>
      <p className="mb-2 text-sm">
        <Link
          href={`/admin/portefeuilles/${deal.portfolio}`}
          className="font-semibold text-link hover:underline"
        >
          ← {p.label}
        </Link>
      </p>
      <PageHeader
        title={c.name}
        description={
          <span className="flex items-baseline gap-2">
            <PortfolioDot portfolio={deal.portfolio} className="size-2.5" />
            <span className="min-w-0 break-words">
              {[p.label, c.contactName, c.city].filter(Boolean).join(" · ")}
            </span>
          </span>
        }
        action={
          <div className="flex flex-wrap gap-2">
            {c.phone ? (
              <Button asChild>
                <a href={telHref(c.phone)}>
                  <Phone aria-hidden="true" />
                  Appeler
                </a>
              </Button>
            ) : null}
            <Button asChild variant={c.phone ? "outline" : "primary"}>
              <Link href={`/admin/fiches/${id}/appel`}>
                <PhoneCall aria-hidden="true" />
                Noter un appel
              </Link>
            </Button>
          </div>
        }
      />
      {deja ? (
        <p
          role="status"
          className="mb-6 rounded-(--radius-control) bg-fluo/25 px-4 py-3 font-medium"
        >
          Cette entreprise était déjà dans ce portefeuille : voici sa fiche.
        </p>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-10">
        <div className="flex min-w-0 flex-col gap-8">
          <Section title="Où ça en est">
            <StageControl dealId={id} stages={p.stages} current={deal.stage} status={deal.status} />
          </Section>

          {script ? (
            <SalesScript
              dealId={id}
              intro={script.intro}
              sections={script.sections}
              values={values}
              callback={deal.details.heure_rappel ?? ""}
              warning={
                !deal.details.phrase_3 && currentSite && !/^aucun/i.test(currentSite)
                  ? "Sa fiche indique déjà un site ou une page. Avant d'appeler, choisissez la phrase 3 qui correspond, juste en dessous."
                  : null
              }
            />
          ) : null}

          {mockup?.url ? (
            <SendMockup
              key={scriptSms ?? "modele"}
              dealId={id}
              url={mockup.url}
              sent={mockup.sent}
              phone={mobile ? formatPhone(mobile) : ""}
              email={given.match(/[^\s,;<>]+@[^\s,;<>]+\.[a-z]{2,}/i)?.[0] ?? c.email}
              message={
                scriptSms ??
                mockupMessage({
                  company: c.name,
                  url: mockup.url,
                  sender: `${user.firstName} ${user.lastName}`,
                })
              }
              callback={spokenTime(deal.details.heure_rappel)}
            />
          ) : mockup ? (
            <p className="text-sm text-muted">
              Pour envoyer sa maquette d&apos;ici, ajoutez son lien dans «&nbsp;Le site&nbsp;».
            </p>
          ) : null}

          <Checklists
            dealId={id}
            portfolio={deal.portfolio}
            stage={deal.stage}
            checks={deal.checks}
          />

          {deal.status === "perdu" ? null : (
            <NextActionPanel
              dealId={id}
              label={deal.nextLabel}
              on={deal.nextOn}
              at={deal.nextAt}
              today={today}
              view={
                deal.nextOn ? (
                  <p className="flex items-baseline justify-between gap-4">
                    <span className="min-w-0 font-semibold break-words">
                      {deal.nextLabel ?? "À contacter"}
                    </span>
                    <span
                      className={cn("shrink-0 font-semibold", late ? "text-danger" : "text-link")}
                    >
                      {dueLabel(deal.nextOn, deal.nextAt, today)}
                    </span>
                  </p>
                ) : (
                  <p className="text-muted">
                    Rien de prévu. Donnez une date pour ne pas l&apos;oublier.
                  </p>
                )
              }
            />
          )}

          <Section title="Tâches">
            <TaskList dealId={id} tasks={deal.tasks} today={today} />
          </Section>

          <Section title="Notes">
            <NoteForm dealId={id} />
            {deal.notes.length ? (
              <ul className="mt-4 flex flex-col gap-2.5">
                {deal.notes.map((n) => (
                  <li
                    key={n.id}
                    className="rounded-(--radius-card) border border-line bg-surface px-4 py-3"
                  >
                    <p className="break-words whitespace-pre-wrap">{n.content}</p>
                    <div className="mt-1 flex items-center justify-between gap-3 text-sm text-muted">
                      {date(n.createdAt)}
                      <DeleteButton action={deleteCrmItem} values={{ id: n.id, kind: "note" }} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
          </Section>
        </div>

        <div className="flex min-w-0 flex-col gap-8">
          <CompanyPanel
            dealId={id}
            sectors={sectors}
            values={{
              name: c.name,
              contact_name: c.contactName,
              contact_role: c.contactRole,
              phone: c.phone,
              email: c.email,
              city: c.city,
              address: c.address,
              sector: c.sector,
              headcount: c.headcount,
            }}
          />
          <DetailsPanel
            dealId={id}
            portfolio={deal.portfolio}
            details={deal.details}
            choices={choices[deal.portfolio]}
          />

          {deal.portfolio === "ia" ? (
            <>
              <Section title="Audits">
                <div className="flex flex-col gap-3">
                  {deal.audits.map((a) => (
                    <Link
                      key={a.id}
                      href={`/admin/audits/${a.id}`}
                      className="flex min-h-14 items-center justify-between gap-3 rounded-(--radius-card) border border-line bg-surface px-4 py-3 transition-colors hover:border-brand"
                    >
                      <span className="font-semibold">Audit terrain</span>
                      <span className="text-sm text-muted">
                        {a.date ? formatDay(a.date, today) : "Sans date"}
                      </span>
                    </Link>
                  ))}
                  <div>
                    <Button asChild variant="outline">
                      <Link href={`/admin/audits/nouveau?fiche=${id}`}>
                        <ClipboardList aria-hidden="true" />
                        Nouvel audit
                      </Link>
                    </Button>
                  </div>
                  {deal.freeAudits.length ? (
                    <LinkAuditForm dealId={id} audits={deal.freeAudits} />
                  ) : null}
                </div>
              </Section>
              <Section title="Pistes proposées">
                <OptionsPanel dealId={id} options={deal.options} />
              </Section>
            </>
          ) : null}

          {p.offer || deal.quotes.length ? (
            <Section title="Devis">
              <QuotePanel
                dealId={id}
                quotes={deal.quotes}
                lines={lines}
                text={quoteText({
                  company: c.name,
                  contact: c.contactName,
                  address: c.address,
                  city: c.city,
                  email: c.email,
                  phone: c.phone,
                  lines,
                })}
                missing={missing}
                today={today}
              />
            </Section>
          ) : null}

          {signed || deal.organizationId ? (
            <Section title="Sur la plateforme">
              <Button asChild variant="outline">
                <Link
                  href={
                    deal.organizationId
                      ? `/admin/entreprises/${deal.organizationId}`
                      : `/admin/entreprises/nouvelle?fiche=${id}`
                  }
                >
                  {deal.organizationId ? "Ouvrir son espace" : "Créer son espace"}
                </Link>
              </Button>
            </Section>
          ) : null}

          <Section title="Autres activités">
            <div className="flex flex-col gap-3">
              {deal.siblings.map((s) => (
                <Link
                  key={s.id}
                  href={`/admin/fiches/${s.id}`}
                  className="flex min-h-12 items-center justify-between gap-3 rounded-(--radius-card) border border-line bg-surface px-4 transition-colors hover:border-brand"
                >
                  <span className="flex items-center gap-2 font-semibold">
                    <PortfolioDot portfolio={s.portfolio} />
                    {PORTFOLIOS[s.portfolio].label}
                  </span>
                  <span className="text-sm text-muted">
                    {s.status === "perdu" ? "Perdu" : stageLabel(s.portfolio, s.stage)}
                  </span>
                </Link>
              ))}
              {otherPortfolios.length ? (
                <OtherPortfolioForm dealId={id} portfolios={otherPortfolios} />
              ) : null}
            </div>
          </Section>

          {deal.history.length ? (
            <details className="group">
              <summary className="min-h-11 cursor-pointer text-lg font-semibold">
                Historique ({deal.history.length})
              </summary>
              <ul className="mt-2 flex flex-col gap-2">
                {deal.history.map((h) => (
                  <li key={h.id} className="flex justify-between gap-4 text-sm">
                    <span className="min-w-0 break-words">{h.content}</span>
                    <span className="shrink-0 text-muted">{date(h.createdAt)}</span>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}

          <DeleteDealButton dealId={id} />
        </div>
      </div>
    </>
  );
}
