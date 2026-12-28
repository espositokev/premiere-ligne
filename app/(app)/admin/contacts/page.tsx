import { Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState, PageHeader, SectionTitle } from "@/components/ui/page";
import { requireSuperAdmin } from "@/lib/auth/current-user";
import { listGuideContacts } from "@/lib/data/guide-contacts";
import { groupGuideContacts, telHref, type GuideContact } from "@/lib/domain/guide-contacts";

import { ContactActions } from "./contact-actions";

export const metadata: Metadata = { title: "Demandes du guide" };

function formatDay(iso: string) {
  return new Date(iso).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Paris",
  });
}

export default async function GuideContactsPage() {
  await requireSuperAdmin();
  const { toCall, called, noConsent } = groupGuideContacts(await listGuideContacts());
  const empty = toCall.length + called.length + noConsent.length === 0;

  return (
    <>
      <p className="mb-2 text-sm">
        <Link
          href="/admin/portefeuilles/formation"
          className="font-semibold text-link hover:underline"
        >
          ← Formation
        </Link>
      </p>
      <PageHeader
        title="Demandes du guide"
        description="Les personnes qui ont demandé le guide sur le site."
      />
      {empty ? (
        <EmptyState
          icon={Phone}
          title="Aucun contact pour l'instant"
          text="Partagez l'adresse de la page /guide : chaque demande apparaîtra ici."
        />
      ) : (
        <div className="flex flex-col gap-8">
          <ContactGroup
            title="À rappeler"
            contacts={toCall}
            emptyText="Tout le monde a été rappelé."
          />
          {called.length ? <ContactGroup title="Déjà rappelés" contacts={called} /> : null}
          {noConsent.length ? (
            <ContactGroup
              title="N'ont pas demandé à être recontactés"
              contacts={noConsent}
              note="Ils ont pris le guide sans donner leur accord : ne les démarchez pas."
              reachable={false}
            />
          ) : null}
        </div>
      )}
    </>
  );
}

function ContactGroup({
  title,
  contacts,
  note,
  emptyText,
  reachable = true,
}: {
  title: string;
  contacts: GuideContact[];
  note?: string;
  emptyText?: string;
  reachable?: boolean;
}) {
  return (
    <section>
      <SectionTitle>
        {title} ({contacts.length})
      </SectionTitle>
      {note ? <p className="-mt-1 mb-3 text-sm text-muted">{note}</p> : null}
      {contacts.length === 0 ? (
        <p className="text-muted">{emptyText}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line rounded-(--radius-card) border border-line bg-surface">
          {contacts.map((c) => (
            <li
              key={c.id}
              className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="font-semibold break-words">
                  {c.dealId ? (
                    <Link href={`/admin/fiches/${c.dealId}`} className="hover:underline">
                      {c.firstName} · {c.company}
                    </Link>
                  ) : (
                    `${c.firstName} · ${c.company}`
                  )}
                </p>
                <p className="text-sm break-all text-muted">
                  {c.email}
                  {c.phone ? ` · ${c.phone}` : ""}
                </p>
                <p className="text-sm text-muted">
                  {c.contactedAt
                    ? `Rappelé le ${formatDay(c.contactedAt)}`
                    : `Demandé le ${formatDay(c.requestedAt)}`}
                  {c.downloaded ? "" : " · pas encore téléchargé"}
                </p>
              </div>
              <ContactActions
                id={c.id}
                href={reachable ? (c.phone ? telHref(c.phone) : `mailto:${c.email}`) : null}
                hrefLabel={c.phone ? "Appeler" : "Écrire"}
                called={c.contactedAt !== null}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
