/* Exam Readiness Score (0–100): indicatore interno di preparazione, non una probabilità.
   Sei dimensioni pesate; quelle senza dati restano «non valutabili» e i pesi si ridistribuiscono sulle altre. */
import { EXAM, QUOTE } from "../exam";
import type { State } from "../leitner";
import { ANALYTICS, type AnalyticsConfig, type DimKey } from "./config";
import { seenBySubject, totalAnswers } from "./evidence";
import type { Dimension, Readiness, Reliability } from "./types";

const clamp = (x: number) => Math.max(0, Math.min(100, x));
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const sd = (a: number[]) => {
  const m = mean(a);
  return Math.sqrt(mean(a.map((x) => (x - m) ** 2)));
};
const pct = (x: number) => `${Math.round(x * 100)}%`;

export const DIM_LABEL: Record<DimKey, string> = {
  sims: "Risultati delle simulazioni",
  accuracy: "Accuratezza delle risposte",
  stability: "Stabilità dei risultati",
  topics: "Preparazione per argomento",
  time: "Gestione del tempo",
  errors: "Errori ricorrenti",
};

/* Accuratezza trasformata in punteggio d'esame atteso rispondendo a tutto: (giuste − 0,5 × sbagliate) su 100 */
export const accuracyToScore = (acc: number) => clamp((acc * EXAM.right + (1 - acc) * EXAM.wrong) * 100);

/* Valore della gestione del tempo per una simulazione con i minuti salvati */
export function timeValue(m: number, tmo: boolean | undefined, cfg: AnalyticsConfig = ANALYTICS): number {
  if (tmo || m >= EXAM.minutes - 0.05) return 30;
  if (m > EXAM.minutes * cfg.readiness.comfortableTimeShare) return 75;
  return 100;
}

export function computeReadiness(S: State, t: number, cfg: AnalyticsConfig = ANALYTICS): Readiness {
  const R = cfg.readiness;
  const answers = totalAnswers(S);
  const sims = [...S.sims].sort((a, b) => a.d - b.d);
  const recent = sims.slice(-R.recentSims);
  const dims: Dimension[] = [];
  const add = (key: DimKey, value: number | null, detail: string) =>
    dims.push({ key, label: DIM_LABEL[key], weight: R.weights[key], available: value !== null, value: value === null ? null : clamp(value), detail });

  /* 1. Simulazioni: media delle più recenti */
  add(
    "sims",
    recent.length ? mean(recent.map((s) => s.sc)) : null,
    recent.length ? `Media delle ultime ${recent.length} simulazioni` : "Nessuna simulazione completa",
  );

  /* 2. Accuratezza: ultimi giorni se ci sono abbastanza risposte, altrimenti tutto lo storico */
  let ra = 0;
  let rc = 0;
  for (let d = t - R.accuracyWindowDays + 1; d <= t; d++) {
    const l = S.log[d];
    if (l) {
      ra += l[0];
      rc += l[1];
    }
  }
  if (ra >= R.minRecentAnswers) add("accuracy", accuracyToScore(rc / ra), `${pct(rc / ra)} di risposte giuste negli ultimi ${R.accuracyWindowDays} giorni`);
  else if (answers >= R.minAnswersAccuracy) {
    const right = Object.values(S.p).reduce((a, e) => a + e[2], 0);
    add("accuracy", accuracyToScore(right / answers), `${pct(right / answers)} di risposte giuste in tutto lo storico`);
  } else add("accuracy", null, `Servono almeno ${R.minAnswersAccuracy} risposte (ne hai ${answers})`);

  /* 3. Stabilità: punteggio prudente = media meno deviazione standard delle ultime simulazioni */
  if (recent.length >= R.minSimsStability) {
    const sc = recent.map((s) => s.sc);
    add("stability", mean(sc) - sd(sc), `Media ${Math.round(mean(sc))}, oscillazione ±${Math.round(sd(sc))} punti`);
  } else add("stability", null, `Servono almeno ${R.minSimsStability} simulazioni (ne hai ${recent.length})`);

  /* 4. Argomenti: domande consolidate (e mezzo punto per quelle in apprendimento), pesate come nella prova */
  if (answers >= R.minAnswers) {
    const seen = seenBySubject(S);
    let v = 0;
    seen.forEach((x, i) => {
      const learning = x.seen - x.mastered;
      v += (QUOTE[i] / EXAM.n) * ((x.mastered + 0.5 * learning) / x.cards);
    });
    const tot = seen.reduce((a, x) => a + x.mastered, 0);
    add("topics", v * 100, `${tot} domande consolidate, pesate per materia come nella prova`);
  } else add("topics", null, `Servono almeno ${R.minAnswers} risposte (ne hai ${answers})`);

  /* 5. Tempo: solo simulazioni in cui i minuti sono stati salvati */
  const timed = recent.filter((s) => typeof s.m === "number");
  if (timed.length) {
    const out = timed.filter((s) => s.tmo || (s.m as number) >= EXAM.minutes - 0.05).length;
    const avgM = mean(timed.map((s) => s.m as number));
    add(
      "time",
      mean(timed.map((s) => timeValue(s.m as number, !!s.tmo, cfg))),
      out ? `Tempo scaduto in ${out} simulazion${out === 1 ? "e" : "i"} su ${timed.length}` : `In media ${Math.round(avgM)} minuti su ${EXAM.minutes}`,
    );
  } else add("time", null, "Valutabile dalla prossima simulazione: le precedenti non hanno salvato i minuti");

  /* 6. Errori ricorrenti: domande sbagliate più volte e ancora deboli */
  const seenN = Object.keys(S.p).length;
  if (seenN >= R.minSeenErrors) {
    const stubborn = Object.values(S.p).filter((e) => e[3] >= 2 && e[0] <= 2).length;
    add("errors", 100 - 300 * (stubborn / seenN), `${stubborn} domande sbagliate più volte e ancora deboli`);
  } else add("errors", null, `Servono almeno ${R.minSeenErrors} domande diverse viste (ne hai ${seenN})`);

  const av = dims.filter((d) => d.available);
  const wsum = av.reduce((a, d) => a + d.weight, 0);
  const wall = dims.reduce((a, d) => a + d.weight, 0);
  const coverage = wsum / wall;
  let reliability: Reliability = "bassa";
  if (sims.length >= R.reliability.high.sims && answers >= R.reliability.high.answers && coverage >= R.reliability.high.coverage) reliability = "alta";
  else if (sims.length >= R.reliability.medium.sims && answers >= R.reliability.medium.answers) reliability = "media";

  if (answers < R.minAnswers || !av.length)
    return {
      score: null,
      dims,
      coverage,
      reliability: null,
      answers,
      sims: sims.length,
      hiddenReason: `Il punteggio compare dopo ${R.minAnswers} risposte: finora ne hai date ${answers}.`,
    };
  const score = av.reduce((a, d) => a + d.weight * (d.value as number), 0) / wsum;
  return { score: Math.round(score), dims, coverage, reliability, answers, sims: sims.length };
}

export function readinessBand(score: number): string {
  if (score >= 80) return "Pronto per l'esame";
  if (score >= 65) return "Buona preparazione";
  if (score >= 50) return "In avvicinamento alla soglia";
  return "Ancora lontano dalla soglia";
}
