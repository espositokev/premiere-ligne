import type { Metadata } from "next";

import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page";
import { requireSuperAdmin } from "@/lib/auth/current-user";

import { NewAuditForm } from "./new-audit-form";

export const metadata: Metadata = { title: "Nouvel audit" };

export default async function NewFieldAuditPage() {
  await requireSuperAdmin();
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Paris" });
  return (
    <>
      <PageHeader
        title="Nouvel audit"
        description="Le reste se remplit pendant la journée, sur place."
      />
      <Card className="max-w-xl">
        <NewAuditForm today={today} />
      </Card>
    </>
  );
}
