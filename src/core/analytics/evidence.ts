/* Estrae dallo stato salvato i conteggi per materia, senza inventare dati che non esistono.
   - Le simulazioni hanno, per materia, giuste / sbagliate / in bianco (campo per).
   - Le schede di studio hanno solo giuste e sbagliate per domanda; il «Non lo so» è registrato come sbagliata,
     e anche le bianche delle simulazioni finiscono nelle sbagliate della scheda. */
import { CARDS, QI, SUBJ } from "../data";
import type { State } from "../leitner";
import type { Counts } from "./types";

const zero = (): Counts => ({ c: 0, w: 0, o: 0 });
export const total = (x: Counts) => x.c + x.w + x.o;

/* Conteggi delle simulazioni per materia, con peso decrescente per le più vecchie */
export function simCounts(S: State, t: number, halfLifeDays: number | null): Counts[] {
  const r = SUBJ.map(zero);
  for (const s of S.sims) {
    const wt = halfLifeDays ? Math.pow(0.5, Math.max(0, t - s.d) / halfLifeDays) : 1;
    SUBJ.forEach((_, i) => {
      const p = s.per?.[i];
      if (!p) return;
      r[i].c += (p[0] || 0) * wt;
      r[i].w += (p[1] || 0) * wt;
      r[i].o += (p[2] || 0) * wt;
    });
  }
  return r;
}

/* Totali di giuste e sbagliate per materia dalle schede (studio + simulazioni) */
export function cardTotals(S: State): { r: number; w: number }[] {
  const out = SUBJ.map(() => ({ r: 0, w: 0 }));
  for (const [id, e] of Object.entries(S.p)) {
    const q = QI.get(+id);
    if (!q) continue;
    out[q.s].r += e[2] || 0;
    out[q.s].w += e[3] || 0;
  }
  return out;
}

/* Tutte le risposte per materia in tre esiti: le bianche sono quelle delle simulazioni,
   tolte dalle sbagliate della scheda dove erano state registrate. */
export function allCounts(S: State): Counts[] {
  const ct = cardTotals(S);
  const sc = simCounts(S, 0, null);
  return ct.map((x, i) => {
    const o = Math.min(sc[i].o, x.w);
    return { c: x.r, w: x.w - o, o };
  });
}

/* Solo le risposte di studio: schede meno le risposte già contate nelle simulazioni */
export function studyCounts(S: State): Counts[] {
  const ct = cardTotals(S);
  const sc = simCounts(S, 0, null);
  return ct.map((x, i) => ({ c: Math.max(0, x.r - sc[i].c), w: Math.max(0, x.w - sc[i].w - sc[i].o), o: 0 }));
}

export const totalAnswers = (S: State): number => Object.values(S.p).reduce((a, e) => a + (e[2] || 0) + (e[3] || 0), 0);

/* Domande diverse viste per materia, e quante ce ne sono */
export function seenBySubject(S: State): { seen: number; cards: number; mastered: number }[] {
  const out = SUBJ.map(() => ({ seen: 0, cards: 0, mastered: 0 }));
  for (const q of CARDS) {
    out[q.s].cards++;
    const e = S.p[q.id];
    if (e) {
      out[q.s].seen++;
      if (e[0] >= 3) out[q.s].mastered++;
    }
  }
  return out;
}

export const sum = (a: Counts[]): Counts => a.reduce((x, y) => ({ c: x.c + y.c, w: x.w + y.w, o: x.o + y.o }), zero());
