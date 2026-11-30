import type { DimKey } from "./config";

/* Probabilità di risposta giusta, sbagliata, in bianco */
export type Theta = [number, number, number];
/* Conteggi (anche frazionari, con i pesi di recenza) di risposte giuste, sbagliate, in bianco */
export interface Counts {
  c: number;
  w: number;
  o: number;
}

export interface Dimension {
  key: DimKey;
  label: string;
  weight: number;
  available: boolean;
  /* 0–100, null se non valutabile */
  value: number | null;
  /* Cosa c'è dietro il valore, oppure perché non è valutabile */
  detail: string;
}

export type Reliability = "bassa" | "media" | "alta";

export interface Readiness {
  score: number | null;
  dims: Dimension[];
  /* Quota del peso totale effettivamente valutata (0–1) */
  coverage: number;
  reliability: Reliability | null;
  answers: number;
  sims: number;
  hiddenReason?: string;
}

export interface Requirement {
  label: string;
  have: number;
  need: number;
  ok: boolean;
  format?: "percent";
}

export interface ProbabilityResult {
  available: boolean;
  requirements: Requirement[];
  /* % di prove virtuali con almeno 60/100 */
  probability?: number;
  /* Intervallo di incertezza sui parametri (percentuali) */
  low?: number;
  high?: number;
  /* Probabilità media calcolata in forma esatta per ogni estrazione dei parametri (controllo del Monte Carlo) */
  exactMean?: number;
  exams?: number;
  draws?: number;
  /* Frequenza di ogni punteggio 0..100 nelle prove virtuali */
  histogram?: number[];
  median?: number;
  p10?: number;
  p90?: number;
  /* Parametri stimati per materia (media a posteriori) */
  thetas?: Theta[];
}

export type Livello = "Eccellente" | "Buono" | "Da consolidare" | "Critico" | "Dati insufficienti";

export interface TopicStat {
  s: number;
  name: string;
  quota: number;
  cards: number;
  seen: number;
  mastered: number;
  answers: number;
  /* Quote di risposte giuste, sbagliate, non date (0–1); null senza risposte */
  pc: number | null;
  pw: number | null;
  po: number | null;
  /* Livello stimato: punteggio atteso per domanda in centesimi, con intervallo */
  level: number | null;
  low: number | null;
  high: number | null;
  livello: Livello;
  /* Andamento nelle simulazioni: ultime N rispetto alle N precedenti (punti netti su 100) */
  trend: number | null;
  series: number[];
}

export type PlanAction =
  | { kind: "rev" }
  | { kind: "sim" }
  | { kind: "drill"; ids: number[]; label: string };

export interface PlanItem {
  key: string;
  priority: number;
  title: string;
  why: string;
  action: PlanAction;
  s?: number;
}
