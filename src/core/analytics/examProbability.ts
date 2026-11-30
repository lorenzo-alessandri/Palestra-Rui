/* Exam Probability Engine: stima la probabilità di superare una simulazione futura.
   Per ogni estrazione dei parametri dal modello bayesiano si simulano più prove virtuali (Monte Carlo).
   La stima è la quota di prove con almeno 60/100; l'intervallo riflette l'incertezza sui parametri. */
import { QUOTE } from "../exam";
import type { State } from "../leitner";
import { ANALYTICS, type AnalyticsConfig } from "./config";
import { sampleThetas, posteriorMean } from "./bayes";
import { seenBySubject, simCounts, studyCounts, totalAnswers } from "./evidence";
import { passProbability, simulateExam } from "./monteCarlo";
import { makeRng, quantile } from "./rng";
import type { Counts, ProbabilityResult, Requirement } from "./types";

export function requirements(S: State, cfg: AnalyticsConfig = ANALYTICS): Requirement[] {
  const P = cfg.probability;
  const seen = seenBySubject(S);
  const covered = seen.filter((x) => x.cards && x.seen / x.cards >= P.topicSeenShare).length;
  return [
    { label: "Simulazioni complete", have: S.sims.length, need: P.minSims, ok: S.sims.length >= P.minSims },
    { label: "Risposte registrate", have: totalAnswers(S), need: P.minAnswers, ok: totalAnswers(S) >= P.minAnswers },
    {
      label: "Materie esercitate",
      have: covered / seen.length,
      need: P.minTopicCoverage,
      ok: covered / seen.length >= P.minTopicCoverage - 1e-9,
      format: "percent",
    },
  ];
}

/* Evidenze usate dal modello d'esame: simulazioni (con peso di recenza) più, se configurato, una quota delle risposte di studio */
export function examEvidence(S: State, t: number, cfg: AnalyticsConfig = ANALYTICS): Counts[] {
  const P = cfg.probability;
  const sc = simCounts(S, t, P.halfLifeDays);
  if (!P.studyWeight) return sc;
  const st = studyCounts(S);
  return sc.map((x, i) => ({ c: x.c + P.studyWeight * st[i].c, w: x.w + P.studyWeight * st[i].w, o: x.o }));
}

export function estimateProbability(S: State, t: number, cfg: AnalyticsConfig = ANALYTICS, seed = cfg.probability.seed): ProbabilityResult {
  const reqs = requirements(S, cfg);
  if (!reqs.every((r) => r.ok)) return { available: false, requirements: reqs };
  return runEngine(examEvidence(S, t, cfg), cfg, seed, reqs);
}

/* Il motore vero e proprio, separato dai dati salvati per poterlo provare con evidenze costruite a mano */
export function runEngine(counts: Counts[], cfg: AnalyticsConfig = ANALYTICS, seed = cfg.probability.seed, reqs: Requirement[] = []): ProbabilityResult {
  const P = cfg.probability;
  const rng = makeRng(seed);
  const hist = new Array(101).fill(0);
  const cond: number[] = [];
  let passed = 0;
  let exams = 0;
  for (let d = 0; d < P.draws; d++) {
    const th = sampleThetas(rng, counts, P.prior, P.poolStrength);
    cond.push(passProbability(th, QUOTE));
    for (let e = 0; e < P.examsPerDraw; e++) {
      const r = simulateExam(rng, th, QUOTE);
      hist[Math.round(r.score)]++;
      if (r.score >= 60) passed++;
      exams++;
    }
  }
  cond.sort((a, b) => a - b);
  const a = (1 - P.interval) / 2;
  const cum = (q: number) => {
    let s = 0;
    for (let i = 0; i <= 100; i++) {
      s += hist[i];
      if (s >= q * exams) return i;
    }
    return 100;
  };
  return {
    available: true,
    requirements: reqs,
    probability: (passed / exams) * 100,
    low: quantile(cond, a) * 100,
    high: quantile(cond, 1 - a) * 100,
    exactMean: (cond.reduce((x, y) => x + y, 0) / cond.length) * 100,
    exams,
    draws: P.draws,
    histogram: hist,
    median: cum(0.5),
    p10: cum(0.1),
    p90: cum(0.9),
    thetas: posteriorMean(counts, P.prior, P.poolStrength).subj,
  };
}
