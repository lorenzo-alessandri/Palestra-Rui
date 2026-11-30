import { describe, expect, it } from "vitest";
import { CURR, MEM } from "../data";
import { blank, mergeInto, type State } from "../leitner";
import { importInto, parseImport } from "../io";
import { makeSim, makeUser, subjOf, T, type SimSpec } from "../../test/fixtures";
import { ANALYTICS, type AnalyticsConfig } from "./config";
import { expectedNet, posteriorMean } from "./bayes";
import { estimateProbability, runEngine } from "./examProbability";
import { allCounts, simCounts } from "./evidence";
import { knowledgeMap } from "./knowledgeMap";
import { passProbability, simulateExam } from "./monteCarlo";
import { computeReadiness, timeValue } from "./readinessScore";
import { makeRng } from "./rng";
import { studyPlan } from "./studyRecommendations";
import { compareSims } from "./trend";
import { QUOTE } from "../exam";
import type { Theta } from "./types";

const cfgWith = (patch: (c: AnalyticsConfig) => void): AnalyticsConfig => {
  const c = structuredClone(ANALYTICS) as AnalyticsConfig;
  patch(c);
  return c;
};
const sims = (n: number, s: SimSpec): SimSpec[] => Array.from({ length: n }, () => ({ ...s }));
const binomTail = (n: number, p: number, k: number) => {
  let s = 0;
  let c = 1;
  for (let i = 0; i <= n; i++) {
    if (i > 0) c = (c * (n - i + 1)) / i;
    if (i >= k) s += c * p ** i * (1 - p) ** (n - i);
  }
  return s;
};

/* ---------- 1. Readiness Score ---------- */
describe("Readiness Score", () => {
  it("calcola la media pesata delle dimensioni disponibili", () => {
    const S = makeUser({ seen: 600, acc: 0.8, sims: sims(5, { c: 40, w: 8, m: 60 }) });
    const r = computeReadiness(S, T);
    const av = r.dims.filter((d) => d.available);
    const exp = av.reduce((a, d) => a + d.weight * d.value!, 0) / av.reduce((a, d) => a + d.weight, 0);
    expect(r.score).toBe(Math.round(exp));
    expect(av.map((d) => d.key).sort()).toEqual(["accuracy", "errors", "sims", "stability", "time", "topics"]);
    expect(r.coverage).toBe(1);
    expect(r.dims.find((d) => d.key === "sims")!.value).toBe(72);
  });

  it("resta tra 0 e 100", () => {
    for (const s of [makeUser({ seen: 300, acc: 0.05, sims: sims(5, { c: 0, w: 50, m: 75, tmo: 1 }) }), makeUser({ seen: 1607, acc: 1, per: 2, sims: sims(5, { c: 50, w: 0, m: 40 }) })]) {
      const r = computeReadiness(s, T);
      expect(r.score).toBeGreaterThanOrEqual(0);
      expect(r.score).toBeLessThanOrEqual(100);
    }
  });
});

/* ---------- 2. Pesi con dati mancanti ---------- */
describe("normalizzazione dei pesi", () => {
  it("non conta come zero le dimensioni senza dati e ridistribuisce i pesi", () => {
    /* nessuna simulazione: sims, stabilità e tempo non valutabili */
    const S = makeUser({ seen: 400, acc: 0.8 });
    const r = computeReadiness(S, T);
    const off = r.dims.filter((d) => !d.available).map((d) => d.key).sort();
    expect(off).toEqual(["sims", "stability", "time"]);
    expect(r.dims.filter((d) => !d.available).every((d) => d.value === null)).toBe(true);
    expect(r.coverage).toBeCloseTo(40 / 100);
    /* cambiare il peso di una dimensione non valutabile non cambia il punteggio */
    const r2 = computeReadiness(S, T, cfgWith((c) => (c.readiness.weights.sims = 90)));
    expect(r2.score).toBe(r.score);
    /* il punteggio è la media delle sole disponibili (né 0 né 100 alle altre) */
    const av = r.dims.filter((d) => d.available);
    expect(r.score).toBe(Math.round(av.reduce((a, d) => a + d.weight * d.value!, 0) / 40));
  });

  it("i pesi stanno in un unico modulo e sommano a 100", () => {
    expect(Object.values(ANALYTICS.readiness.weights).reduce((a, b) => a + b, 0)).toBe(100);
  });
});

/* ---------- 5. Stima bayesiana ---------- */
describe("stima bayesiana (Dirichlet gerarchico)", () => {
  const prior: Theta = [1, 1, 1];
  it("senza dati restituisce il prior", () => {
    const pm = posteriorMean(QUOTE.map(() => ({ c: 0, w: 0, o: 0 })), prior, 12);
    pm.subj.forEach((t) => t.forEach((x) => expect(x).toBeCloseTo(1 / 3)));
  });
  it("con molti dati segue le frequenze osservate", () => {
    const pm = posteriorMean([{ c: 700, w: 200, o: 100 }], prior, 12);
    expect(pm.subj[0][0]).toBeCloseTo(0.7, 1);
    expect(pm.subj[0][2]).toBeCloseTo(0.1, 1);
  });
  it("con pochi dati avvicina la materia alla media complessiva (smoothing gerarchico)", () => {
    const counts = [
      { c: 400, w: 400, o: 0 },
      { c: 2, w: 0, o: 0 },
    ];
    const pm = posteriorMean(counts, prior, 12);
    /* 2 su 2 giuste non diventano il 100%: restano vicine alla media del 50% */
    expect(pm.subj[1][0]).toBeGreaterThan(pm.global[0]);
    expect(pm.subj[1][0]).toBeLessThan(0.65);
  });
  it("punteggio atteso per domanda", () => {
    expect(expectedNet([1, 0, 0])).toBe(100);
    expect(expectedNet([0.6, 0, 0.4])).toBeCloseTo(60);
    expect(expectedNet([0, 1, 0])).toBe(-50);
  });
});

/* ---------- 6. Monte Carlo ---------- */
describe("Monte Carlo", () => {
  it("probabilità esatta coerente con la binomiale", () => {
    const th = QUOTE.map((): Theta => [0.6, 0, 0.4]);
    expect(passProbability(th, QUOTE)).toBeCloseTo(binomTail(50, 0.6, 30), 10);
    expect(passProbability(QUOTE.map((): Theta => [1, 0, 0]), QUOTE)).toBeCloseTo(1);
    expect(passProbability(QUOTE.map((): Theta => [0, 1, 0]), QUOTE)).toBeCloseTo(0);
  });
  it("una prova virtuale ha 50 quesiti e il punteggio delle regole d'esame", () => {
    const r = simulateExam(makeRng(1), QUOTE.map((): Theta => [0.7, 0.2, 0.1]), QUOTE);
    expect(r.c + r.w + r.o).toBe(50);
    expect(r.score).toBe(Math.max(0, 2 * r.c - r.w));
  });
  it("almeno 10.000 prove, istogramma completo, stima vicina al calcolo esatto", () => {
    const counts = QUOTE.map((k) => ({ c: k * 7 * 0.72, w: k * 7 * 0.2, o: k * 7 * 0.08 }));
    const r = runEngine(counts);
    expect(r.exams).toBeGreaterThanOrEqual(10000);
    expect(r.histogram!.reduce((a, b) => a + b, 0)).toBe(r.exams);
    expect(Math.abs(r.probability! - r.exactMean!)).toBeLessThan(2.5);
    expect(r.low!).toBeLessThanOrEqual(r.exactMean!);
    expect(r.high!).toBeGreaterThanOrEqual(r.exactMean!);
    expect(r.high! - r.low!).toBeGreaterThan(0);
  });
  it("l'intervallo si stringe con più dati (incertezza sui parametri)", () => {
    const few = runEngine(QUOTE.map((k) => ({ c: k * 2 * 0.7, w: k * 2 * 0.2, o: k * 2 * 0.1 })));
    const many = runEngine(QUOTE.map((k) => ({ c: k * 40 * 0.7, w: k * 40 * 0.2, o: k * 40 * 0.1 })));
    expect(many.high! - many.low!).toBeLessThan(few.high! - few.low!);
  });
});

/* ---------- 7. Argomenti senza dati ---------- */
describe("argomenti senza dati", () => {
  it("restano «Dati insufficienti», senza percentuali inventate", () => {
    const S = blank();
    CURR.filter((id) => subjOf(id) === 0)
      .slice(0, 60)
      .forEach((id) => (S.p[id] = [3, T + 7, 2, 0]));
    const km = knowledgeMap(S);
    expect(km[0].livello).not.toBe("Dati insufficienti");
    for (const k of km.slice(1)) {
      expect(k.livello).toBe("Dati insufficienti");
      expect(k.level).toBeNull();
      expect(k.pc).toBeNull();
      expect(k.answers).toBe(0);
    }
  });
  it("non dà «Eccellente» con pochissime risposte", () => {
    const S = blank();
    CURR.filter((id) => subjOf(id) === 6)
      .slice(0, 15)
      .forEach((id) => (S.p[id] = [3, T + 7, 3, 0]));
    const k = knowledgeMap(S)[6];
    expect(k.answers).toBe(45);
    expect(k.livello).not.toBe("Eccellente");
  });
});

/* ---------- 8. Storici incompleti ---------- */
describe("storici incompleti", () => {
  it("simulazioni senza dettaglio, senza minuti e con materie mancanti non rompono nulla", () => {
    const S = makeUser({ seen: 500, acc: 0.75 });
    for (let i = 0; i < 6; i++) {
      const s = makeSim({ c: 38, w: 8 }, i, T - i);
      delete s.q;
      if (i === 0) s.per = s.per.slice(0, 3);
      S.sims.push(s);
    }
    const r = computeReadiness(S, T);
    expect(r.dims.find((d) => d.key === "time")!.available).toBe(false);
    expect(r.score).not.toBeNull();
    const p = estimateProbability(S, T);
    expect(p.available).toBe(true);
    expect(Number.isFinite(p.probability!)).toBe(true);
    expect(() => knowledgeMap(S)).not.toThrow();
  });
  it("le bianche vengono tolte dalle sbagliate delle schede, mai sotto zero", () => {
    const S = blank();
    S.sims.push(makeSim({ c: 0, w: 0, o: 50 }, 1, T));
    const a = allCounts(S);
    a.forEach((x) => {
      expect(x.w).toBeGreaterThanOrEqual(0);
      expect(x.o).toBe(0);
    });
  });
});

/* ---------- 9. Dati insufficienti per la previsione ---------- */
describe("dati insufficienti", () => {
  it("con 4 simulazioni la probabilità non viene calcolata", () => {
    const S = makeUser({ seen: 800, acc: 0.8, sims: sims(4, { c: 40, w: 8 }) });
    const p = estimateProbability(S, T);
    expect(p.available).toBe(false);
    expect(p.probability).toBeUndefined();
    expect(p.requirements.find((r) => r.label.startsWith("Simulazioni"))).toMatchObject({ have: 4, need: 5, ok: false });
  });
  it("serve anche la copertura delle materie", () => {
    /* 5 simulazioni ma quasi nessuna domanda di studio */
    const S = makeUser({ seen: 0, acc: 0.8, sims: sims(5, { c: 40, w: 8 }) });
    const p = estimateProbability(S, T);
    expect(p.available).toBe(false);
    expect(p.requirements.find((r) => r.format === "percent")!.ok).toBe(false);
  });
});

/* ---------- 10–11. Importazione, esportazione, dati precedenti ---------- */
describe("importazione ed esportazione", () => {
  it("esporta e reimporta senza perdere nulla, minuti e storico readiness compresi", () => {
    const S = makeUser({ seen: 300, acc: 0.7, sims: sims(6, { c: 38, w: 10, m: 70 }) });
    S.rd = { [T - 1]: 55, [T]: 58 };
    S.sims[5].tmo = 1;
    const r = parseImport(JSON.stringify(S));
    expect(r.ok).toBe(true);
    const { S: back } = importInto(null, (r as { ok: true; data: Partial<State> }).data);
    expect(back.p).toEqual(S.p);
    expect(back.sims).toEqual(S.sims);
    expect(back.rd).toEqual(S.rd);
    expect(computeReadiness(back, T)).toEqual(computeReadiness(S, T));
    expect(estimateProbability(back, T).probability).toBe(estimateProbability(S, T).probability);
  });
  it("l'unione non sovrascrive le simulazioni e non duplica", () => {
    const A = makeUser({ seen: 100, acc: 0.7, sims: sims(2, { c: 30, w: 10 }) });
    const B = structuredClone(A);
    B.sims.push(makeSim({ c: 44, w: 4 }, 9, T + 1));
    mergeInto(A, B);
    mergeInto(A, B);
    expect(A.sims.length).toBe(3);
  });
  it("rifiuta file che non sono esportazioni", () => {
    expect(parseImport("ciao").ok).toBe(false);
    expect(parseImport('{"x":1}').ok).toBe(false);
  });
  it("legge i file della versione precedente (senza cfg, rd, minuti, dettaglio)", () => {
    const old = {
      v: 1,
      t: 1,
      p: { [CURR[0]]: [3, T + 3, 2, 1], [CURR[1]]: [1, T, 0, 2] },
      sims: [{ d: T - 3, c: 30, w: 12, o: 8, sc: 48, per: [[9, 4, 2], [9, 4, 2], [6, 2, 2], [3, 1, 0], [1, 1, 0], [1, 0, 1], [1, 0, 1]] }],
      log: { [T - 3]: [53, 32] },
      intro: {},
    };
    const r = parseImport(JSON.stringify(old));
    expect(r.ok).toBe(true);
    const { S } = importInto(null, (r as { ok: true; data: Partial<State> }).data);
    expect(S.sims.length).toBe(1);
    expect(S.rd).toBeUndefined();
    expect(() => computeReadiness(S, T)).not.toThrow();
    expect(estimateProbability(S, T).available).toBe(false);
    expect(knowledgeMap(S)[0].answers).toBeGreaterThan(0);
  });
});

describe("identificativi delle domande", () => {
  it("i progressi salvati su una copia di un doppione passano al numero canonico, gli altri restano uguali", () => {
    const [can, copia] = [...MEM.values()].find((g) => g.length > 1)!;
    const old = { p: { [copia]: [2, T + 3, 1, 0], [CURR[5]]: [1, T, 0, 1] }, sims: [], log: {}, intro: {} };
    const { S } = importInto(null, old as unknown as Partial<State>);
    expect(Object.keys(S.p).map(Number).sort((a, b) => a - b)).toEqual([can, CURR[5]].sort((a, b) => a - b));
    expect(S.p[can]).toEqual([2, T + 3, 1, 0]);
  });
});

/* ---------- 12. Riproducibilità ---------- */
describe("riproducibilità", () => {
  const counts = QUOTE.map((k) => ({ c: k * 5 * 0.7, w: k * 5 * 0.2, o: k * 5 * 0.1 }));
  it("stesso seme, stesso risultato", () => {
    expect(runEngine(counts, ANALYTICS, 42)).toEqual(runEngine(counts, ANALYTICS, 42));
  });
  it("semi diversi: risultati vicini ma non identici", () => {
    const a = runEngine(counts, ANALYTICS, 1);
    const b = runEngine(counts, ANALYTICS, 2);
    expect(a.histogram).not.toEqual(b.histogram);
    expect(Math.abs(a.probability! - b.probability!)).toBeLessThan(3);
  });
});

/* ---------- Profili utente ---------- */
describe("profili utente", () => {
  it("utente senza risposte", () => {
    const S = blank();
    const r = computeReadiness(S, T);
    expect(r.score).toBeNull();
    expect(r.hiddenReason).toBeTruthy();
    expect(r.dims.every((d) => !d.available)).toBe(true);
    expect(estimateProbability(S, T).available).toBe(false);
    expect(knowledgeMap(S).every((k) => k.livello === "Dati insufficienti")).toBe(true);
    expect(studyPlan(S, T, knowledgeMap(S), r).map((i) => i.key)).toContain("sim");
  });

  it("utente con poche risposte", () => {
    const S = makeUser({ seen: 15, acc: 0.9, per: 2 });
    expect(computeReadiness(S, T).score).toBeNull();
    const S2 = makeUser({ seen: 30, acc: 0.9, per: 2 });
    const r2 = computeReadiness(S2, T);
    expect(r2.score).not.toBeNull();
    expect(r2.reliability).toBe("bassa");
    expect(estimateProbability(S2, T).available).toBe(false);
  });

  it("utente con molte risposte corrette", () => {
    const S = makeUser({ seen: 1500, acc: 0.95, sims: sims(6, { c: 46, w: 2, m: 55 }) });
    const r = computeReadiness(S, T);
    expect(r.score!).toBeGreaterThanOrEqual(80);
    expect(r.reliability).toBe("alta");
    const p = estimateProbability(S, T);
    expect(p.probability!).toBeGreaterThan(99);
    expect(knowledgeMap(S).filter((k) => k.livello === "Eccellente").length).toBeGreaterThan(3);
  });

  it("utente con molti errori", () => {
    const S = makeUser({ seen: 900, acc: 0.45, sims: sims(6, { c: 24, w: 22, m: 70 }) });
    const r = computeReadiness(S, T);
    expect(r.score!).toBeLessThan(45);
    const p = estimateProbability(S, T);
    expect(p.probability!).toBeLessThan(1);
    const km = knowledgeMap(S);
    expect(km.filter((k) => k.livello === "Critico").length).toBeGreaterThan(3);
    const plan = studyPlan(S, T, km, r);
    expect(plan.some((i) => i.key.startsWith("cons-") || i.key.startsWith("rep-"))).toBe(true);
    /* le attività per materia puntano a domande vere di quella materia */
    for (const it of plan) if (it.action.kind === "drill" && it.s !== undefined) expect(it.action.ids.every((id) => subjOf(id) === it.s)).toBe(true);
  });

  it("utente con risultati molto variabili", () => {
    const steady = makeUser({ seen: 900, acc: 0.75, sims: [40, 40, 40, 40, 40].map((c) => ({ c, w: 2, m: 60 })) });
    const wild = makeUser({ seen: 900, acc: 0.75, sims: [48, 32, 47, 33, 40].map((c) => ({ c, w: 2, m: 60 })) });
    const st = (S: State) => computeReadiness(S, T).dims.find((d) => d.key === "stability")!.value!;
    expect(computeReadiness(steady, T).dims[0].value).toBe(computeReadiness(wild, T).dims[0].value);
    expect(st(wild)).toBeLessThan(st(steady) - 10);
    /* stessa media, ma risultati ballerini abbassano il Readiness Score */
    expect(computeReadiness(wild, T).score!).toBeLessThan(computeReadiness(steady, T).score!);
  });

  it("utente con buoni risultati ma tempi insufficienti", () => {
    const ok = makeUser({ seen: 1000, acc: 0.85, sims: sims(5, { c: 42, w: 6, m: 62 }) });
    const late = makeUser({ seen: 1000, acc: 0.85, sims: sims(5, { c: 42, w: 6, m: 75, tmo: 1 }) });
    const tv = (S: State) => computeReadiness(S, T).dims.find((d) => d.key === "time")!;
    expect(tv(ok).value).toBe(100);
    expect(tv(late).value).toBe(30);
    expect(tv(late).detail).toContain("Tempo scaduto");
    expect(computeReadiness(late, T).score!).toBeLessThan(computeReadiness(ok, T).score!);
    expect(timeValue(70, false)).toBe(75);
    /* il piano lo segnala quando suggerisce una simulazione */
    late.sims.forEach((s) => (s.d = T - 6));
    const plan = studyPlan(late, T, knowledgeMap(late), computeReadiness(late, T));
    expect(plan.find((i) => i.key === "sim")!.why).toMatch(/temp/);
  });
});

/* ---------- Piano di studio e andamento ---------- */
describe("piano di studio e andamento", () => {
  it("il piano resta vario: al massimo due attività dello stesso tipo e due per materia", () => {
    const S = makeUser({ seen: 1200, acc: 0.4, per: 4, sims: sims(6, { c: 22, w: 24, m: 70 }) });
    const plan = studyPlan(S, T, knowledgeMap(S), computeReadiness(S, T));
    const kinds = plan.map((i) => i.key.split("-")[0]);
    for (const k of new Set(kinds)) expect(kinds.filter((x) => x === k).length).toBeLessThanOrEqual(2);
    for (let s = 0; s < 7; s++) expect(plan.filter((i) => i.s === s).length).toBeLessThanOrEqual(2);
  });
  it("niente andamento per materia con troppo pochi quesiti in simulazione", () => {
    const S = makeUser({ seen: 300, acc: 0.7, sims: sims(4, { c: 35, w: 10 }) });
    const km = knowledgeMap(S);
    /* Previdenza: 2 quesiti per prova, 4 prove = 8 quesiti tra ultime e precedenti */
    expect(km[6].trend).toBeNull();
  });
  it("usa i ripassi del sistema Leitner esistente", () => {
    const S = makeUser({ seen: 200, acc: 0.7, due: true });
    const plan = studyPlan(S, T, knowledgeMap(S), computeReadiness(S, T));
    expect(plan[0].key).toBe("rev");
    expect(plan[0].title).toContain("200");
  });
  it("confronta le ultime 5 simulazioni con le precedenti", () => {
    const S = makeUser({ seen: 300, acc: 0.7, sims: [...sims(5, { c: 30, w: 10 }), ...sims(5, { c: 40, w: 10 })] });
    const c = compareSims(S)!;
    expect(c.prev.mean).toBe(50);
    expect(c.last.mean).toBe(70);
    expect(c.delta).toBe(20);
    expect(compareSims(makeUser({ seen: 10, acc: 1, sims: sims(5, { c: 30, w: 0 }) }))).toBeNull();
  });
  it("le simulazioni recenti pesano di più", () => {
    const S = blank();
    S.sims.push(makeSim({ c: 20, w: 20 }, 1, T - 60), makeSim({ c: 45, w: 2 }, 2, T));
    const w = simCounts(S, T, 30);
    const tot = w.reduce((a, x) => ({ c: a.c + x.c, w: a.w + x.w }), { c: 0, w: 0 });
    expect(tot.c / (tot.c + tot.w)).toBeGreaterThan((20 + 45) / (20 + 20 + 45 + 2));
  });
});
