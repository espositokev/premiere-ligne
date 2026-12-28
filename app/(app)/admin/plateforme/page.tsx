import { Building2, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader, SectionTitle } from "@/components/ui/page";
import { requireSuperAdmin } from "@/lib/auth/current-user";
import { getOrganizationActivity, getPlatformStats } from "@/lib/data/platform";

import { OrganizationTable } from "../organization-table";

export const metadata: Metadata = { title: "Espaces clients" };

const LINKS = [
  { label: "Entreprises", hint: "Les espaces de vos clients", href: "/admin/entreprises" },
  { label: "Modèles de matrice", hint: "Copiés chez chaque client", href: "/admin/modeles" },
  { label: "Consignes IA", hint: "Pour les Dojos et les appels", href: "/admin/consignes-ia" },
  { label: "Journal", hint: "Qui a fait quoi", href: "/admin/journal" },
];

export default async function PlatformPage() {
  await requireSuperAdmin();
  const [{ organizations, activeUsers, pendingInvitations }, activity] = await Promise.all([
    getPlatformStats(),
    getOrganizationActivity(),
  ]);

  const activeOrganizations = organizations.filter((o) => o.status === "actif").length;

  const stats = [
    { label: "Entreprises actives", value: activeOrganizations },
    { label: "Utilisateurs actifs sur 30 jours", value: activeUsers },
    { label: "Invitations en attente", value: pendingInvitations },
  ];

  return (
    <>
      <PageHeader
        title="Espaces clients"
        description="L'application de vos clients formation."
        action={
          <Button asChild>
            <Link href="/admin/entreprises/nouvelle">
              <Plus aria-hidden="true" />
              Nouvelle entreprise
            </Link>
          </Button>
        }
      />
      <ul className="mb-8 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {LINKS.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="flex h-full min-h-16 flex-col justify-center rounded-(--radius-card) border border-line bg-surface px-4 py-3 transition-colors duration-100 hover:border-brand active:bg-bone"
            >
              <span className="font-semibold">{link.label}</span>
              <span className="text-sm text-muted">{link.hint}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <p className="font-display text-4xl font-semibold">{stat.value}</p>
            <p className="mt-1 text-sm text-muted">{stat.label}</p>
          </Card>
        ))}
      </div>
      {activity.length ? (
        <section className="mb-8">
          <SectionTitle
            aside={
              <a
                href="/admin/export"
                download
                className="text-sm font-semibold text-link hover:underline"
              >
                Exporter (CSV)
              </a>
            }
          >
            Activité par entreprise
          </SectionTitle>
          <div className="overflow-x-auto rounded-(--radius-card) border border-line bg-surface">
            <table className="w-full min-w-[36rem] text-left text-sm">
              <thead className="border-b border-line bg-bone text-xs text-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">Entreprise</th>
                  <th className="px-4 py-3 font-semibold">Connectés 30 j</th>
                  <th className="px-4 py-3 font-semibold">Coachings du mois</th>
                  <th className="px-4 py-3 font-semibold">Évaluations du mois</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {activity.map((o) => (
                  <tr key={o.id} className="hover:bg-bone">
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/entreprises/${o.id}`}
                        className="font-semibold hover:underline"
                      >
                        {o.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      {o.activeUsers30d} <span className="text-muted">/ {o.members}</span>
                    </td>
                    <td className="px-4 py-3 tabular-nums">{o.coachingsThisMonth}</td>
                    <td className="px-4 py-3 tabular-nums">{o.evaluationsThisMonth}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
      <SectionTitle>Entreprises</SectionTitle>
      {organizations.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="Aucune entreprise cliente"
          text="Créez le premier espace client, puis invitez son responsable."
          action={
            <Button asChild>
              <Link href="/admin/entreprises/nouvelle">Créer une entreprise</Link>
            </Button>
          }
        />
      ) : (
        <OrganizationTable />
      )}
    </>
  );
}
