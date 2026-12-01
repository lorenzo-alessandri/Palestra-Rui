import { describe, expect, it } from "vitest";
import { riassumi, type StatRaw } from "./statistiche";

const OGGI = 20_000;
const base: StatRaw = {
  generato: "2026-12-01T15:00:00Z",
  iscritti: 5,
  iscritti_7: 2,
  iscritti_30: 5,
  accesso: { google: 3, email: 2 },
  con_progressi: 4,
  attivi_7: 3,
  attivi_30: 4,
  viste: [0, 50, 300, 1200],
  giorni: [
    [OGGI - 40, 100, 50, 1], // fuori dagli ultimi 30 giorni
    [OGGI - 2, 60, 45, 2],
    [OGGI, 40, 30, 1],
  ],
  simulazioni: [
    [OGGI - 10, 72, 40, 8, 2],
    [OGGI - 9, 55, 30, 10, 10],
    [OGGI - 1, 60, 33, 6, 11],
  ],
  utenti_con_simulazioni: 2,
  domande: [
    [1, 2, 8, 3], // 80% di errore, 3 utenti
    [2, 9, 1, 4], // 10%
    [3, 0, 9, 2], // solo 2 utenti: esclusa dalle difficili
    [4, 1, 2, 3], // meno di 5 risposte: esclusa
    [999999, 1, 9, 5], // quesito inesistente: ignorato
  ],
};

describe("statistiche del gestore", () => {
  const s = riassumi(base, OGGI);

  it("conta iscritti, accessi e attività", () => {
    expect([s.iscritti, s.nuovi7, s.google, s.email, s.attivi7]).toEqual([5, 2, 3, 2, 3]);
  });

  it("usa solo gli ultimi 30 giorni e riempie i giorni vuoti", () => {
    expect(s.giorni).toHaveLength(30);
    expect(s.giorni.at(-1)).toEqual({ d: OGGI, risposte: 40, utenti: 1 });
    expect(s.giorni.at(-2)!.risposte).toBe(0);
    expect(s.risposte30).toBe(100);
    expect(s.giuste30).toBeCloseTo(0.75);
  });

  it("riassume le simulazioni con la soglia ufficiale di 60", () => {
    expect(s.sim.n).toBe(3);
    expect(s.sim.media).toBeCloseTo(62.33, 1);
    expect(s.sim.idonei).toBeCloseTo(2 / 3);
    expect(s.sim.ultime30).toBe(3);
    expect(s.simSettimane.reduce((a, w) => a + w.n, 0)).toBe(3);
  });

  it("divide gli utenti per domande viste", () => {
    expect(s.fasceViste.map((f) => f.n)).toEqual([1, 1, 1, 0, 1]);
    expect(s.visteMediana).toBe(175);
  });

  it("ordina le domande difficili e scarta quelle con pochi dati", () => {
    expect(s.minUtenti).toBe(3);
    expect(s.difficili.map((d) => d.id)).toEqual([1, 2]);
    expect(s.difficili[0].errore).toBeCloseTo(0.8);
    expect(s.difficili[0].testo.length).toBeGreaterThan(10);
  });

  it("calcola l'errore per materia", () => {
    const m = s.materie[0];
    expect(m.risposte).toBe(32);
    expect(m.errore).toBeCloseTo(20 / 32);
    expect(s.materie.some((x) => x.errore === null)).toBe(true);
  });

  it("con un solo utente abbassa la soglia di utenti per domanda", () => {
    const uno = riassumi({ ...base, con_progressi: 1, domande: [[1, 1, 4, 1]] }, OGGI);
    expect(uno.minUtenti).toBe(1);
    expect(uno.difficili).toHaveLength(1);
  });

  it("senza dati non va in errore", () => {
    const vuoto = riassumi({ ...base, viste: [], giorni: [], simulazioni: [], domande: [], con_progressi: 0 }, OGGI);
    expect(vuoto.sim.media).toBeNull();
    expect(vuoto.giuste30).toBeNull();
    expect(vuoto.visteMediana).toBeNull();
    expect(vuoto.difficili).toEqual([]);
  });
});
