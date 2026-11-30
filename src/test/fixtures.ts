/* Utenti costruiti a mano per i test: niente dati inventati dal modello, solo stati salvati verosimili. */
import { CURR, QI, SUBJ } from "../core/data";
import { examScore, QUOTE } from "../core/exam";
import { blank, type Entry, type SimRec, type State } from "../core/leitner";
import { makeRng } from "../core/analytics/rng";

export const T = 20800; /* un giorno fisso */

export interface SimSpec {
  c: number;
  w: number;
  o?: number;
  m?: number;
  tmo?: 1;
  d?: number;
}

/* Distribuisce 50 esiti sulle materie con le quote della prova */
export function makeSim(spec: SimSpec, seed: number, d: number): SimRec {
  const o = spec.o ?? 50 - spec.c - spec.w;
  const out: number[] = [...Array(spec.c).fill(0), ...Array(spec.w).fill(1), ...Array(o).fill(2)];
  const rng = makeRng(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  const per = SUBJ.map(() => [0, 0, 0]);
  let k = 0;
  QUOTE.forEach((q, i) => {
    for (let j = 0; j < q; j++) per[i][out[k++]]++;
  });
  const rec: SimRec = { d: spec.d ?? d, c: spec.c, w: spec.w, o, sc: examScore(spec.c, spec.w), per };
  if (spec.m !== undefined) rec.m = spec.m;
  if (spec.tmo) rec.tmo = 1;
  return rec;
}

export interface UserSpec {
  /* domande diverse viste, nell'ordine del curriculum */
  seen: number;
  /* quota di risposte giuste nello studio */
  acc: number;
  /* risposte per domanda */
  per?: number;
  sims?: SimSpec[];
  /* scadenza dei ripassi: true = tutte scadute oggi */
  due?: boolean;
}

export function makeUser(u: UserSpec): State {
  const S = blank();
  const per = u.per ?? 3;
  const rng = makeRng(99);
  CURR.slice(0, u.seen).forEach((id) => {
    let r = 0;
    let w = 0;
    for (let k = 0; k < per; k++) rng() < u.acc ? r++ : w++;
    const lv = w === 0 ? 4 : w >= 2 ? 1 : 2;
    S.p[id] = [lv, u.due ? T : T + 5, r, w] as Entry;
  });
  let tot = 0;
  let ok = 0;
  for (const e of Object.values(S.p)) {
    tot += e[2] + e[3];
    ok += e[2];
  }
  /* registro giornaliero: le risposte spalmate sugli ultimi 10 giorni */
  if (tot) for (let d = 0; d < 10; d++) S.log[T - d] = [Math.round(tot / 10), Math.round(ok / 10)];
  (u.sims || []).forEach((s, i, a) => S.sims.push(makeSim(s, 1000 + i, T - (a.length - 1 - i) * 2)));
  return S;
}

export const subjOf = (id: number) => QI.get(id)!.s;
