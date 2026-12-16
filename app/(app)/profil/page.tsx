import type { Metadata } from "next";

import { PersonalShell } from "@/components/layout/personal-shell";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page";
import { requireUser } from "@/lib/auth/current-user";
import { currentTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

import { setTheme } from "./actions";
import { ProfileForm } from "./profile-form";

const THEME_OPTIONS = [
  { value: "light", label: "Clair" },
  { value: "dark", label: "Sombre" },
  { value: "auto", label: "Comme mon appareil" },
] as const;

export const metadata: Metadata = { title: "Mon profil" };

export default async function ProfilePage() {
  const user = await requireUser();
  const theme = await currentTheme();
  return (
    <PersonalShell>
      <PageHeader title="Mon profil" description={user.email} />
      <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <Card>
          <ProfileForm firstName={user.firstName} lastName={user.lastName} phone={user.phone} />
        </Card>
        <Card>
          <CardTitle>Connexion</CardTitle>
          <CardDescription className="mt-2 text-sm">
            Pas de mot de passe : à chaque connexion, un code à usage unique est envoyé à{" "}
            <strong className="break-all text-ink">{user.email}</strong>. Pour changer
            d&apos;adresse, demandez à votre responsable.
          </CardDescription>
        </Card>
        <Card className="lg:col-start-2">
          <CardTitle>Apparence</CardTitle>
          <CardDescription className="mt-2 text-sm">Sur cet appareil.</CardDescription>
          <form action={setTheme} className="mt-4 flex flex-col gap-2" aria-label="Apparence">
            {THEME_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="submit"
                name="theme"
                value={option.value}
                aria-pressed={theme === option.value}
                className={cn(
                  "flex min-h-11 items-center justify-between rounded-(--radius-control) border px-4 text-left font-medium",
                  theme === option.value ? "border-brand bg-brand/5" : "border-line hover:bg-bone",
                )}
              >
                {option.label}
                {theme === option.value ? (
                  <span aria-hidden="true" className="size-2.5 rounded-full bg-brand" />
                ) : null}
              </button>
            ))}
          </form>
        </Card>
      </div>
    </PersonalShell>
  );
}
