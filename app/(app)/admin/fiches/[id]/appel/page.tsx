import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Checklists } from "@/components/crm/checklists";
import { CallForm } from "@/components/crm/call-form";
import { PortfolioDot } from "@/components/crm/portfolio-dot";
import { PageHeader } from "@/components/ui/page";
import { requireSuperAdmin } from "@/lib/auth/current-user";
import { now } from "@/lib/clock";
import { getDeal } from "@/lib/data/crm";
import { parisDay, PORTFOLIOS, suggestedDate, type CallOutcome } from "@/lib/domain/crm";
import { uuidSchema } from "@/lib/validation/schemas";

export const metadata: Metadata = { title: "Noter un appel" };

export default async function LogCallPage({ params }: PageProps<"/admin/fiches/[id]/appel">) {
  await requireSuperAdmin();
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();
  const deal = await getDeal(id);
  if (!deal) notFound();
  const today = parisDay(now());
  const suggest = (outcome: CallOutcome) =>
    suggestedDate(deal.portfolio, outcome, deal.followups, today);
  const who = deal.company.contactName?.split(" ")[0] ?? deal.company.name;

  return (
    <div className="mx-auto max-w-xl">
      <p className="mb-2 text-sm">
        <Link href={`/admin/fiches/${id}`} className="font-semibold text-link hover:underline">
          ← {deal.company.name}
        </Link>
      </p>
      <PageHeader
        title={`Appel avec ${who}`}
        description={
          <span className="flex items-center gap-2">
            <PortfolioDot portfolio={deal.portfolio} className="size-2.5" />
            {PORTFOLIOS[deal.portfolio].label}
          </span>
        }
      />
      <div className="mb-8 empty:hidden">
        <Checklists
          dealId={id}
          portfolio={deal.portfolio}
          stage={deal.stage}
          checks={deal.checks}
          others={false}
        />
      </div>
      <CallForm
        dealId={id}
        back="jour"
        suggested={{
          sans_reponse: suggest("sans_reponse"),
          a_rappeler: suggest("a_rappeler"),
          rendez_vous: suggest("rendez_vous"),
          pas_interesse: null,
        }}
      />
    </div>
  );
}
