/* Regole della prova IVASS, in un solo posto: le usano la simulazione e il motore statistico. */
import { SUBJ } from "./data";

export const EXAM = {
  /* quesiti per prova */
  n: 50,
  /* durata in minuti */
  minutes: 75,
  /* punti per risposta */
  right: 1,
  wrong: -0.5,
  blank: 0,
  /* soglia di idoneità, in centesimi */
  pass: 60,
} as const;

/* Quesiti per materia in una prova (la somma fa 50) */
export const QUOTE: readonly number[] = SUBJ.map((s) => s.k);

/* Punteggio grezzo: giuste × 1 + sbagliate × (−0,5); le bianche valgono 0 */
export const rawPoints = (c: number, w: number, o = 0): number => c * EXAM.right + w * EXAM.wrong + o * EXAM.blank;

/* Punteggio finale in centesimi = (punteggio grezzo / 50) × 100, mai sotto zero, arrotondato al decimo */
export const examScore = (c: number, w: number): number => Math.round((Math.max(0, rawPoints(c, w)) / EXAM.n) * 100 * 10) / 10;

export const isPass = (score: number): boolean => score >= EXAM.pass;

/* In mezzi punti ogni risposta vale +2, −1 o 0: idoneo se 2·giuste − sbagliate ≥ questa soglia (60) */
export const PASS_HALF_POINTS = Math.ceil((EXAM.pass / 100) * EXAM.n * 2 - 1e-9);
