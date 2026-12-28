import { describe, expect, it } from "vitest";

import {
  groupGuideContacts,
  guideContactsPurgeLimit,
  telHref,
  type GuideContact,
} from "@/lib/domain/guide-contacts";
import { guideRequestSchema } from "@/lib/validation/schemas";

const contact = (over: Partial<GuideContact>): GuideContact => ({
  id: "1",
  firstName: "Paul",
  company: "Garage",
  email: "paul@garage.test",
  phone: null,
  consent: true,
  requestedAt: "2027-02-01T09:00:00Z",
  downloaded: true,
  contactedAt: null,
  dealId: null,
  ...over,
});

describe("contacts du guide", () => {
  it("met les demandes les plus anciennes en tête des personnes à rappeler", () => {
    const groups = groupGuideContacts([
      contact({ id: "recent", requestedAt: "2027-02-03T09:00:00Z" }),
      contact({ id: "ancien", requestedAt: "2027-02-01T09:00:00Z" }),
      contact({ id: "fait", contactedAt: "2027-02-04T09:00:00Z" }),
    ]);
    expect(groups.toCall.map((c) => c.id)).toEqual(["ancien", "recent"]);
    expect(groups.called.map((c) => c.id)).toEqual(["fait"]);
  });

  it("ne propose jamais de rappeler quelqu'un sans son accord", () => {
    const groups = groupGuideContacts([contact({ consent: false })]);
    expect(groups.toCall).toHaveLength(0);
    expect(groups.noConsent).toHaveLength(1);
  });

  it("conserve un contact 3 ans", () => {
    expect(guideContactsPurgeLimit(new Date("2030-02-01T00:00:00Z")).toISOString()).toBe(
      "2027-02-01T00:00:00.000Z",
    );
  });

  it("prépare le lien d'appel", () => {
    expect(telHref("06 12.34-56 78")).toBe("tel:0612345678");
    expect(telHref("+33 6 12 34 56 78")).toBe("tel:+33612345678");
  });
});

describe("formulaire du guide", () => {
  const valid = { first_name: " Paul ", company: "Garage", email: "Paul@Garage.FR", phone: "" };

  it("accepte une demande sans téléphone ni accord", () => {
    expect(guideRequestSchema.parse(valid)).toEqual({
      first_name: "Paul",
      company: "Garage",
      email: "paul@garage.fr",
      phone: null,
      consent: false,
    });
  });

  it("retient l'accord seulement si la case est cochée", () => {
    expect(guideRequestSchema.parse({ ...valid, consent: "on" }).consent).toBe(true);
  });

  it("refuse un email ou un téléphone invalide", () => {
    expect(guideRequestSchema.safeParse({ ...valid, email: "paul" }).success).toBe(false);
    expect(guideRequestSchema.safeParse({ ...valid, phone: "appelez-moi" }).success).toBe(false);
  });
});
