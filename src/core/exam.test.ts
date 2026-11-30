import { describe, expect, it } from "vitest";
import { EXAM, examScore, isPass, PASS_HALF_POINTS, QUOTE, rawPoints } from "./exam";

describe("regole d'esame", () => {
  it("50 quesiti, 75 minuti, +1 / −0,5 / 0, soglia 60", () => {
    expect(EXAM).toMatchObject({ n: 50, minutes: 75, right: 1, wrong: -0.5, blank: 0, pass: 60 });
    expect(QUOTE.reduce((a, b) => a + b, 0)).toBe(50);
  });

  it("punteggio finale = punteggio grezzo / 50 × 100", () => {
    expect(rawPoints(40, 10)).toBe(35);
    expect(examScore(50, 0)).toBe(100);
    expect(examScore(40, 10)).toBe(70);
    expect(examScore(29, 1)).toBe(57);
    expect(examScore(0, 0)).toBe(0);
  });

  it("non scende sotto zero", () => {
    expect(examScore(0, 50)).toBe(0);
    expect(examScore(5, 30)).toBe(0);
  });

  it("le combinazioni del Metodo arrivano esattamente a 60", () => {
    expect(examScore(30, 0)).toBe(60);
    expect(examScore(34, 8)).toBe(60);
    expect(examScore(36, 12)).toBe(60);
  });

  it("soglia di idoneità", () => {
    expect(isPass(60)).toBe(true);
    expect(isPass(59.9)).toBe(false);
    expect(isPass(examScore(30, 1))).toBe(false);
    expect(PASS_HALF_POINTS).toBe(60);
  });
});

describe("compatibilità con la formula della versione precedente", () => {
  it("stesso punteggio per ogni combinazione di giuste e sbagliate", () => {
    const vecchia = (c: number, w: number) => Math.round(Math.max(0, c - w / 2) * 2 * 10) / 10;
    for (let c = 0; c <= 50; c++) for (let w = 0; c + w <= 50; w++) expect(examScore(c, w)).toBe(vecchia(c, w));
  });
});
