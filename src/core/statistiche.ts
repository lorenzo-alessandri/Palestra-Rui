/* Statistiche del gestore: trasforma i numeri aggregati che arrivano dal database (funzione statistiche_gestore)
   in indicatori leggibili. Logica pura, senza rete: si prova con dati finti. */
import { EXAM } from "./exam";
import { QI, SUBJ } from "./data";

export interface StatRaw {
  generato: string;
  iscritti: number;
  iscritti_7: number;
  iscritti_30: number;
  accesso: Record<string, number>;
  con_progressi: number;
  attivi_7: number;
  attivi_30: number;
  /* domande viste da ciascun utente */
  viste: number[];
  /* [giorno, risposte, giuste, utenti] */
  giorni: [number, number, number, number][];
  /* [giorno, punteggio, giuste, sbagliate, omesse] */
  simulazioni: [number, number, number, number, number][];
  utenti_con_simulazioni: number;
  /* [quesito, giuste, sbagliate, utenti] */
  domande: [number, number, number, number][];
}

export interface DomandaDifficile {
  id: number;
  materia: string;
  testo: string;
  giuste: number;
  sbagliate: number;
  utenti: number;
  errore: number;
}

export interface Statistiche {
  generato: Date;
  iscritti: number;
  nuovi7: number;
  nuovi30: number;
  google: number;
  email: number;
  conProgressi: number;
  attivi7: number;
  attivi30: number;
  /* risposte date negli ultimi 30 giorni e quota di giuste */
  risposte30: number;
  giuste30: number | null;
  /* una voce per ognuno degli ultimi 30 giorni, anche se vuoto */
  giorni: { d: number; risposte: number; utenti: number }[];
  /* quanti utenti hanno visto quante domande */
  fasceViste: { label: string; n: number }[];
  visteMediana: number | null;
  sim: { n: number; utenti: number; media: number | null; idonei: number | null; ultime30: number };
  simSettimane: { d: number; n: number; media: number }[];
  materie: { nome: string; risposte: number; errore: number | null }[];
  difficili: DomandaDifficile[];
  /* minimo di utenti diversi perché una domanda entri tra le difficili */
  minUtenti: number;
}

const FASCE: [string, number, number][] = [
  ["Nessuna", 0, 0],
  ["1–99", 1, 99],
  ["100–499", 100, 499],
  ["500–999", 500, 999],
  ["1.000 e oltre", 1000, Infinity],
];

const mediana = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

export function riassumi(r: StatRaw, oggi: number): Statistiche {
  /* attività degli ultimi 30 giorni, oggi compreso */
  const perGiorno = new Map(r.giorni.map(([d, ris, , ut]) => [d, { risposte: ris, utenti: ut }]));
  const giorni = Array.from({ length: 30 }, (_, i) => {
    const d = oggi - 29 + i;
    return { d, ...(perGiorno.get(d) ?? { risposte: 0, utenti: 0 }) };
  });
  const recenti = r.giorni.filter(([d]) => d > oggi - 30);
  const risposte30 = recenti.reduce((a, g) => a + g[1], 0);
  const giusteTot30 = recenti.reduce((a, g) => a + g[2], 0);

  const sims = r.simulazioni;
  const media = sims.length ? sims.reduce((a, s) => a + s[1], 0) / sims.length : null;
  const idonei = sims.length ? sims.filter((s) => s[1] >= EXAM.pass).length / sims.length : null;

  /* simulazioni per settimana (lunedì come inizio), ultime 12 settimane con almeno una prova */
  const lunedi = (d: number) => d - ((d + 3) % 7); // il 1/1/1970 era giovedì
  const sett = new Map<number, number[]>();
  for (const s of sims) {
    const k = lunedi(s[0]);
    sett.set(k, [...(sett.get(k) ?? []), s[1]]);
  }
  const simSettimane = [...sett.entries()]
    .sort((a, b) => a[0] - b[0])
    .slice(-12)
    .map(([d, xs]) => ({ d, n: xs.length, media: xs.reduce((a, b) => a + b, 0) / xs.length }));

  /* materie e domande difficili */
  const perMateria = SUBJ.map(() => ({ g: 0, s: 0 }));
  const utentiAttivi = Math.max(1, r.con_progressi);
  const minUtenti = Math.min(3, utentiAttivi);
  const difficili: DomandaDifficile[] = [];
  for (const [id, g, s, u] of r.domande) {
    const q = QI.get(id);
    if (!q) continue;
    perMateria[q.s].g += g;
    perMateria[q.s].s += s;
    if (u >= minUtenti && g + s >= 5 && s > 0)
      difficili.push({ id, materia: SUBJ[q.s].s, testo: q.q, giuste: g, sbagliate: s, utenti: u, errore: s / (g + s) });
  }
  difficili.sort((a, b) => b.errore - a.errore || b.sbagliate - a.sbagliate || a.id - b.id);

  return {
    generato: new Date(r.generato),
    iscritti: r.iscritti,
    nuovi7: r.iscritti_7,
    nuovi30: r.iscritti_30,
    google: r.accesso.google ?? 0,
    email: r.accesso.email ?? 0,
    conProgressi: r.con_progressi,
    attivi7: r.attivi_7,
    attivi30: r.attivi_30,
    risposte30,
    giuste30: risposte30 ? giusteTot30 / risposte30 : null,
    giorni,
    fasceViste: FASCE.map(([label, lo, hi]) => ({ label, n: r.viste.filter((v) => v >= lo && v <= hi).length })),
    visteMediana: mediana(r.viste),
    sim: {
      n: sims.length,
      utenti: r.utenti_con_simulazioni,
      media,
      idonei,
      ultime30: sims.filter((s) => s[0] > oggi - 30).length,
    },
    simSettimane,
    materie: SUBJ.map((m, i) => {
      const t = perMateria[i].g + perMateria[i].s;
      return { nome: m.s, risposte: t, errore: t ? perMateria[i].s / t : null };
    }),
    difficili: difficili.slice(0, 20),
    minUtenti,
  };
}
