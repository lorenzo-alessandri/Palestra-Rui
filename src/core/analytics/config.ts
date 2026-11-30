/* Tutti i parametri di RUI Exam Intelligence in un solo modulo: pesi, soglie e impostazioni del modello. */

export const READINESS_WEIGHTS = {
  /* Risultati delle simulazioni complete */
  sims: 35,
  /* Accuratezza delle risposte */
  accuracy: 20,
  /* Stabilità dei risultati */
  stability: 15,
  /* Preparazione per argomento */
  topics: 15,
  /* Gestione del tempo */
  time: 10,
  /* Errori ricorrenti */
  errors: 5,
};
export type DimKey = keyof typeof READINESS_WEIGHTS;

export const ANALYTICS = {
  readiness: {
    weights: READINESS_WEIGHTS,
    /* Sotto questo numero di risposte il Readiness Score non viene mostrato */
    minAnswers: 50,
    /* Simulazioni recenti considerate */
    recentSims: 5,
    /* Simulazioni necessarie per valutare la stabilità */
    minSimsStability: 3,
    /* Risposte necessarie per l'accuratezza; finestra recente preferita se abbastanza piena */
    minAnswersAccuracy: 50,
    accuracyWindowDays: 14,
    minRecentAnswers: 100,
    /* Domande diverse viste necessarie per valutare gli errori ricorrenti */
    minSeenErrors: 50,
    /* Gestione del tempo: sotto questa quota di tempo usato la consegna è comoda */
    comfortableTimeShare: 0.9,
    /* Affidabilità dei dati */
    reliability: {
      high: { sims: 5, answers: 500, coverage: 0.9 },
      medium: { sims: 2, answers: 200 },
    },
  },
  probability: {
    /* Requisiti minimi per mostrare la probabilità */
    minSims: 5,
    minAnswers: 200,
    minTopicCoverage: 0.7,
    /* Una materia è «coperta» se ne hai visto almeno questa quota di domande diverse */
    topicSeenShare: 0.2,
    /* Monte Carlo: estrazioni dei parametri × prove simulate per estrazione (almeno 10.000 prove) */
    draws: 2000,
    examsPerDraw: 5,
    /* Prior di Dirichlet (giusta, sbagliata, in bianco) per la media complessiva */
    prior: [1, 1, 1] as [number, number, number],
    /* Forza dello smoothing gerarchico: quante «risposte virtuali» della media complessiva pesano su ogni materia */
    poolStrength: 12,
    /* Le simulazioni più vecchie pesano meno: dopo questi giorni contano la metà (null = tutte uguali) */
    halfLifeDays: 30 as number | null,
    /* Peso delle risposte di studio nel modello d'esame (0 = solo risposte date in simulazione) */
    studyWeight: 0,
    /* Ampiezza dell'intervallo di incertezza */
    interval: 0.9,
    seed: 20261203,
  },
  knowledge: {
    /* Sotto queste risposte la materia è «Dati insufficienti» */
    minAnswers: 30,
    /* «Eccellente» solo con almeno queste risposte */
    excellentMinAnswers: 80,
    /* Soglie sul livello stimato (punteggio atteso per domanda, in centesimi) */
    excellent: 80,
    good: 65,
    consolidate: 50,
    poolStrength: 12,
    draws: 600,
    /* Andamento: confronto tra le ultime N simulazioni e le N precedenti */
    trendWindow: 5,
    /* Quesiti minimi della materia in ciascuna delle due finestre per mostrare l'andamento */
    trendMinQuestions: 10,
  },
  plan: {
    maxItems: 6,
    /* Livello a cui portare ogni materia */
    targetLevel: 70,
    /* Sotto questa quota di domande viste la materia è poco esercitata */
    lowCoverage: 0.5,
    /* Intervallo più largo di così = stima incerta */
    wideInterval: 30,
    /* Dopo quanti giorni senza simulazioni ne suggeriamo una */
    simEveryDays: 3,
    drillSize: 40,
    /* Al massimo tante attività dello stesso tipo, perché il piano resti vario */
    maxPerKind: 2,
  },
};
export type AnalyticsConfig = typeof ANALYTICS;
