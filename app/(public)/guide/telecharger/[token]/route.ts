import { readFile } from "node:fs/promises";
import path from "node:path";

import { NextResponse, type NextRequest } from "next/server";

import { guideOpen } from "@/lib/features";
import { createServiceClient } from "@/lib/supabase/service";
import { uuidSchema } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

/**
 * Téléchargement du guide : le lien contient un jeton tiré au hasard, donné après le formulaire.
 * Un jeton inconnu renvoie vers le formulaire.
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/guide/telecharger/[token]">,
) {
  if (!guideOpen()) return new NextResponse(null, { status: 404 });
  const form = NextResponse.redirect(new URL("/guide", request.url));
  const token = uuidSchema.safeParse((await params).token);
  if (!token.success) return form;

  const service = createServiceClient();
  const { data: contact, error } = await service
    .from("guide_contacts")
    .select("id, downloaded_at")
    .eq("download_token", token.data)
    .maybeSingle();
  if (error) console.error("[guide] téléchargement", error.message);
  if (!contact) return form;

  const pdf = await readFile(path.join(process.cwd(), "content", "guide-premiere-ligne.pdf"));
  if (!contact.downloaded_at) {
    await service
      .from("guide_contacts")
      .update({ downloaded_at: new Date().toISOString() })
      .eq("id", contact.id);
  }
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="Guide Premiere Ligne.pdf"',
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
