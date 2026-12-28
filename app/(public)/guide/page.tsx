import { Check } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";

import { guideOpen } from "@/lib/features";
import { fr } from "@/lib/i18n/fr";

import { GuideForm } from "./guide-form";

const copy = fr.guide;

export const metadata: Metadata = {
  title: copy.metaTitle,
  description: copy.metaDescription,
};

export default function GuidePage() {
  if (!guideOpen()) notFound();
  return (
    <section className="bg-forest text-bone">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 sm:px-6 md:min-h-[calc(100svh-4rem)] md:grid-cols-[1fr_minmax(0,27rem)] md:items-center md:gap-14 md:py-16">
        <div>
          <h1 className="text-[2rem] leading-[1.1] font-semibold tracking-[-0.02em] sm:text-5xl">
            {copy.title}
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-8 text-bone/75">{copy.lead}</p>
          <div className="mt-8 hidden items-center gap-8 md:flex">
            <Image
              src="/guide/couverture.webp"
              alt={copy.coverAlt}
              width={720}
              height={1018}
              sizes="13rem"
              priority
              className="w-48 shrink-0 rounded-xl border border-bone/20"
            />
            <Points />
          </div>
        </div>
        <GuideForm />
        <div className="md:hidden">
          <Points />
        </div>
      </div>
    </section>
  );
}

function Points() {
  return (
    <ul className="flex flex-col gap-4">
      {copy.points.map((point) => (
        <li key={point} className="flex gap-3 leading-7">
          <Check aria-hidden="true" className="mt-1 size-5 shrink-0 text-fluo" />
          {point}
        </li>
      ))}
    </ul>
  );
}
