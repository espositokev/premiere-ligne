import { describe, expect, it } from "vitest";

import { greeting } from "@/lib/domain/greeting";

describe("salutation de l'accueil", () => {
  it("dit bonjour ou bonsoir selon l'heure de Paris", () => {
    expect(greeting("Julien", new Date("2026-12-16T08:00:00Z"))).toBe("Bonjour Julien");
    expect(greeting("Julien", new Date("2026-12-16T17:30:00Z"))).toBe("Bonsoir Julien");
    expect(greeting("  ", new Date("2026-12-16T08:00:00Z"))).toBe("Bonjour");
  });
});
