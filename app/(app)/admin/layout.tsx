import { AppShell, type ShellNavItem } from "@/components/layout/app-shell";
import { getMySpaces, requireSuperAdmin } from "@/lib/auth/current-user";
import { listDeals } from "@/lib/data/crm";
import { PORTFOLIOS } from "@/lib/domain/crm";

const NAV: ShellNavItem[] = [
  { label: "Aujourd'hui", href: "/admin", icon: "today", exact: true },
  {
    label: "Portefeuilles",
    href: "/admin/portefeuilles",
    icon: "portfolio",
    also: ["/admin/fiches", "/admin/audits", "/admin/contacts"],
  },
  { label: "Clients", href: "/admin/clients", icon: "contact" },
  {
    label: "Espaces clients",
    tabLabel: "Espaces",
    href: "/admin/plateforme",
    icon: "building",
    also: ["/admin/entreprises", "/admin/modeles", "/admin/consignes-ia", "/admin/journal"],
  },
  { label: "Profil", href: "/profil", icon: "profile" },
];

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const user = await requireSuperAdmin();
  const [spaces, deals] = await Promise.all([getMySpaces(), listDeals()]);
  return (
    <AppShell
      nav={NAV}
      contextLabel="Administration"
      userName={`${user.firstName} ${user.lastName}`}
      showSpacesLink={spaces.length > 0}
      searchPlaceholder="Un nom ou un numéro de téléphone"
      people={deals.map((d) => ({
        label: d.name,
        href: `/admin/fiches/${d.id}`,
        hint: PORTFOLIOS[d.portfolio].short,
        keywords: [d.contact, d.city, d.sector].filter(Boolean).join(" "),
        phones: d.phones,
      }))}
    >
      {children}
    </AppShell>
  );
}
