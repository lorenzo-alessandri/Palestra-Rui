/* Evoluzione della preparazione nel tempo. */
import type { State } from "../leitner";

const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

export interface Overview {
  accuracy: number | null;
  answers: number;
  last5: number | null;
  best: number | null;
  sims: number;
}

export function overview(S: State): Overview {
  let r = 0;
  let n = 0;
  for (const e of Object.values(S.p)) {
    r += e[2];
    n += e[2] + e[3];
  }
  const sc = [...S.sims].sort((a, b) => a.d - b.d).map((s) => s.sc);
  return {
    accuracy: n ? r / n : null,
    answers: n,
    last5: mean(sc.slice(-5)),
    best: sc.length ? Math.max(...sc) : null,
    sims: sc.length,
  };
}

export interface Confronto {
  last: { n: number; mean: number; acc: number };
  prev: { n: number; mean: number; acc: number };
  delta: number;
}

/* Ultime N simulazioni rispetto alle N precedenti (servono almeno N + 1 simulazioni) */
export function compareSims(S: State, N = 5): Confronto | null {
  const sims = [...S.sims].sort((a, b) => a.d - b.d);
  if (sims.length < N + 1) return null;
  const g = (a: typeof sims) => ({
    n: a.length,
    mean: mean(a.map((s) => s.sc))!,
    acc: a.reduce((x, s) => x + s.c, 0) / a.reduce((x, s) => x + s.c + s.w + s.o, 0),
  });
  const last = g(sims.slice(-N));
  const prev = g(sims.slice(-2 * N, -N));
  return { last, prev, delta: last.mean - prev.mean };
}

export interface Punto {
  d: number;
  v: number;
}

/* Accuratezza per settimana (dal registro giornaliero), ultime W settimane */
export function weeklyAccuracy(S: State, t: number, W = 8): Punto[] {
  const out: Punto[] = [];
  for (let k = W - 1; k >= 0; k--) {
    let a = 0;
    let c = 0;
    for (let d = t - k * 7 - 6; d <= t - k * 7; d++) {
      const l = S.log[d];
      if (l) {
        a += l[0];
        c += l[1];
      }
    }
    if (a >= 20) out.push({ d: t - k * 7, v: (c / a) * 100 });
  }
  return out;
}

export const readinessSeries = (S: State): Punto[] =>
  Object.entries(S.rd || {})
    .map(([d, v]) => ({ d: +d, v }))
    .sort((a, b) => a.d - b.d);

export const simSeries = (S: State): Punto[] => [...S.sims].sort((a, b) => a.d - b.d).map((s) => ({ d: s.d, v: s.sc }));
