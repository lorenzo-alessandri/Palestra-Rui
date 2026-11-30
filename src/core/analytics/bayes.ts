/* Modello bayesiano degli esiti di una risposta (giusta, sbagliata, in bianco).
   Livello 1: media complessiva θg ~ Dirichlet(prior + tutte le risposte).
   Livello 2: ogni materia θs ~ Dirichlet(κ·θg + risposte della materia).
   κ (poolStrength) è lo smoothing gerarchico: una materia con poche risposte resta vicina alla media complessiva,
   una materia con molte risposte segue i propri dati. */
import { EXAM } from "../exam";
import { dirichlet, quantile, type Rng } from "./rng";
import type { Counts, Theta } from "./types";
import { sum } from "./evidence";

const vec = (x: Counts): Theta => [x.c, x.w, x.o];
const norm3 = (a: number[]): Theta => {
  const s = a[0] + a[1] + a[2];
  return [a[0] / s, a[1] / s, a[2] / s];
};

/* Medie a posteriori (stima puntuale, senza campionare) */
export function posteriorMean(counts: Counts[], prior: Theta, kappa: number): { global: Theta; subj: Theta[] } {
  const g = vec(sum(counts));
  const global = norm3([prior[0] + g[0], prior[1] + g[1], prior[2] + g[2]]);
  const subj = counts.map((x) => norm3([kappa * global[0] + x.c, kappa * global[1] + x.w, kappa * global[2] + x.o]));
  return { global, subj };
}

/* Un'estrazione congiunta dei parametri: prima la media complessiva, poi ogni materia */
export function sampleThetas(rng: Rng, counts: Counts[], prior: Theta, kappa: number): Theta[] {
  const g = vec(sum(counts));
  const tg = dirichlet(rng, [prior[0] + g[0], prior[1] + g[1], prior[2] + g[2]]);
  return counts.map((x) => dirichlet(rng, [kappa * tg[0] + x.c, kappa * tg[1] + x.w, kappa * tg[2] + x.o]) as Theta);
}

/* Punteggio atteso per domanda, in centesimi: (P(giusta)·1 + P(sbagliata)·(−0,5)) × 100 */
export const expectedNet = (t: Theta): number => (t[0] * EXAM.right + t[1] * EXAM.wrong + t[2] * EXAM.blank) * 100;

/* Livello per materia con intervallo di credibilità, per campionamento */
export function subjectLevels(
  rng: Rng,
  counts: Counts[],
  prior: Theta,
  kappa: number,
  draws: number,
  interval: number,
): { mean: number; low: number; high: number }[] {
  const acc: number[][] = counts.map(() => []);
  for (let d = 0; d < draws; d++) {
    const th = sampleThetas(rng, counts, prior, kappa);
    th.forEach((t, i) => acc[i].push(expectedNet(t)));
  }
  const pm = posteriorMean(counts, prior, kappa);
  const a = (1 - interval) / 2;
  return acc.map((v, i) => {
    v.sort((x, y) => x - y);
    return { mean: expectedNet(pm.subj[i]), low: quantile(v, a), high: quantile(v, 1 - a) };
  });
}
