import { describe, expect, it } from "vitest";

import { easeOutCubic, formatDisplayNumber, parseDisplayNumber } from "@/lib/domain/count-up";
import { crossesMastery } from "@/lib/domain/evaluation";

describe("parseDisplayNumber", () => {
  it("lit un pourcentage", () => {
    expect(parseDisplayNumber("45 %")).toEqual({
      prefix: "",
      value: 45,
      decimals: 0,
      suffix: " %",
    });
  });
  it("lit une décimale à virgule", () => {
    expect(parseDisplayNumber("1,7")).toEqual({ prefix: "", value: 1.7, decimals: 1, suffix: "" });
  });
  it("garde le texte autour", () => {
    expect(parseDisplayNumber("+6 pts")).toMatchObject({ prefix: "+", value: 6, suffix: " pts" });
  });
  it("ignore un texte sans nombre", () => {
    expect(parseDisplayNumber("–")).toBeNull();
  });
});

describe("formatDisplayNumber", () => {
  const n = parseDisplayNumber("1,7")!;
  it("part de zéro et arrive à la valeur exacte", () => {
    expect(formatDisplayNumber(n, 0)).toBe("0,0");
    expect(formatDisplayNumber(n, 1)).toBe("1,7");
  });
  it("ralentit à l'arrivée", () => {
    expect(easeOutCubic(0.5)).toBeGreaterThan(0.5);
  });
});

describe("crossesMastery", () => {
  it("détecte le passage de 2 à 3", () => {
    expect(crossesMastery(2, 3)).toBe(true);
    expect(crossesMastery(1, 4)).toBe(true);
  });
  it("ignore les autres cas", () => {
    expect(crossesMastery(3, 4)).toBe(false);
    expect(crossesMastery(2, 2)).toBe(false);
    expect(crossesMastery(undefined, 3)).toBe(false);
    expect(crossesMastery(2, null)).toBe(false);
  });
});
