/* Mappa delle conoscenze: per ogni materia risposte, esiti, andamento e livello stimato. */
import { SUBJ } from "../data";
import { EXAM, QUOTE } from "../exam";
import type { State } from "../leitner";
import { subjectLevels } from "./bayes";
import { ANALYTICS, type AnalyticsConfig } from "./config";
import { allCounts, seenBySubject, total } from "./evidence";
import { makeRng } from "./rng";
import type { Livello, TopicStat } from "./types";

export function classify(level: number | null, answers: number, cfg: AnalyticsConfig = ANALYTICS): Livello {
  const K = cfg.knowledge;
  if (level === null || answers < K.minAnswers) return "Dati insufficienti";
  if (level >= K.excellent) return answers >= K.excellentMinAnswers ? "Eccellente" : "Buono";
  if (level >= K.good) return "Buono";
  if (level >= K.consolidate) return "Da consolidare";
  return "Critico";
}

/* Punteggio netto su 100 di una materia in un gruppo di simulazioni; null se non ci sono quesiti di quella materia */
function net(sims: State["sims"], s: number, min = 1): number | null {
  let c = 0;
  let w = 0;
  let n = 0;
  for (const x of sims) {
    const p = x.per?.[s];
    if (!p) continue;
    c += p[0];
    w += p[1];
    n += p[0] + p[1] + p[2];
  }
  return n >= min ? ((c * EXAM.right + w * EXAM.wrong) / n) * 100 : null;
}

export function knowledgeMap(S: State, cfg: AnalyticsConfig = ANALYTICS): TopicStat[] {
  const K = cfg.knowledge;
  const counts = allCounts(S);
  const seen = seenBySubject(S);
  const lv = subjectLevels(makeRng(cfg.probability.seed + 7), counts, cfg.probability.prior, K.poolStrength, K.draws, cfg.probability.interval);
  const sims = [...S.sims].sort((a, b) => a.d - b.d);
  const N = K.trendWindow;
  const last = sims.slice(-N);
  const prev = sims.slice(-2 * N, -N);
  return SUBJ.map((sb, i) => {
    const x = counts[i];
    const n = total(x);
    const has = n >= K.minAnswers;
    const a = net(last, i, K.trendMinQuestions);
    const b = net(prev, i, K.trendMinQuestions);
    return {
      s: i,
      name: sb.s,
      quota: QUOTE[i],
      cards: seen[i].cards,
      seen: seen[i].seen,
      mastered: seen[i].mastered,
      answers: n,
      pc: n ? x.c / n : null,
      pw: n ? x.w / n : null,
      po: n ? x.o / n : null,
      level: has ? lv[i].mean : null,
      low: has ? lv[i].low : null,
      high: has ? lv[i].high : null,
      livello: classify(has ? lv[i].mean : null, n, cfg),
      trend: a !== null && b !== null ? a - b : null,
      series: sims.slice(-10).map((s) => net([s], i)).filter((v): v is number => v !== null),
    };
  });
}
