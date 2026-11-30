/* Simulazione di prove d'esame virtuali, date le probabilità di risposta per materia. */
import { EXAM, examScore, PASS_HALF_POINTS } from "../exam";
import { categorical, type Rng } from "./rng";
import type { Theta } from "./types";

/* Una prova virtuale: per ogni materia tanti quesiti quanti nella prova vera, ognuno giusto, sbagliato o in bianco */
export function simulateExam(rng: Rng, thetas: Theta[], quote: readonly number[]): { c: number; w: number; o: number; score: number } {
  let c = 0;
  let w = 0;
  let o = 0;
  quote.forEach((k, i) => {
    for (let j = 0; j < k; j++) {
      const x = categorical(rng, thetas[i]);
      if (x === 0) c++;
      else if (x === 1) w++;
      else o++;
    }
  });
  return { c, w, o, score: examScore(c, w) };
}

/* Probabilità esatta di idoneità dati i parametri: distribuzione dei mezzi punti (giusta +2, sbagliata −1, bianca 0) */
export function passProbability(thetas: Theta[], quote: readonly number[]): number {
  const off = EXAM.n;
  const size = EXAM.n * 3 + 1;
  let p = new Float64Array(size);
  p[off] = 1;
  quote.forEach((k, i) => {
    const [pc, pw, po] = thetas[i];
    for (let j = 0; j < k; j++) {
      const q = new Float64Array(size);
      for (let h = 0; h < size; h++) {
        const v = p[h];
        if (!v) continue;
        q[h + 2] += v * pc;
        q[h - 1] += v * pw;
        q[h] += v * po;
      }
      p = q;
    }
  });
  let s = 0;
  for (let h = off + PASS_HALF_POINTS; h < size; h++) s += p[h];
  return Math.min(1, Math.max(0, s));
}
