import { describe, expect, it } from "vitest";

import { mockupMessage } from "@/lib/domain/crm";
import {
  formatPhone,
  isMobile,
  phoneDigits,
  phoneQuery,
  phonesIn,
  smsHref,
} from "@/lib/domain/phone";

describe("numéros de téléphone", () => {
  it("ramène toutes les écritures au même numéro", () => {
    for (const value of ["06 12 34 56 78", "06.12.34.56.78", "+33 6 12 34 56 78", "0033612345678"])
      expect(phoneDigits(value)).toBe("0612345678");
    expect(formatPhone("+33612345678")).toBe("06 12 34 56 78");
  });
  it("retrouve les numéros dans un texte", () => {
    expect(
      phonesIn(
        "Portable : 06 76 81 93 74. Fixe 05.46.76.87.44, +33 (0)7 11 22 33 44, 1973, 53 ans",
      ),
    ).toEqual(["0676819374", "0546768744", "0711223344"]);
    expect(phonesIn("SIREN 314 174 806")).toEqual([]);
  });
  it("distingue un portable d'un fixe", () => {
    expect(isMobile("07 12 34 56 78")).toBe(true);
    expect(isMobile("05 46 05 07 88")).toBe(false);
    expect(isMobile("")).toBe(false);
  });
  it("reconnaît une recherche par numéro", () => {
    expect(phoneQuery("+33 6 12 34")).toBe("061234");
    expect(phoneQuery("06")).toBeNull();
    expect(phoneQuery("Garage 17")).toBeNull();
  });
  it("prépare le SMS avec le lien entier", () => {
    const body = mockupMessage({ company: "Paul & Fils", url: "https://x.fr/", sender: "Kevin" });
    const href = smsHref("06 12 34 56 78", body);
    expect(href.startsWith("sms:0612345678?&body=")).toBe(true);
    expect(decodeURIComponent(href.split("body=")[1]!)).toBe(body);
    expect(body).toContain("Paul & Fils");
  });
});
