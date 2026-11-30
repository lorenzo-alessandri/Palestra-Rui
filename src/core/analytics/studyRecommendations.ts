/* Piano di studio: attività ordinate per priorità, costruite sui dati reali.
   Usa il sistema di ripasso esistente (Leitner) per i ripassi e per scegliere le domande deboli. */
import { CARDS, CURR, QI } from "../data";
import { EXAM } from "../exam";
import { dueIds, type State } from "../leitner";
import { ANALYTICS, type AnalyticsConfig } from "./config";
import type { PlanItem, Readiness, TopicStat } from "./types";

export function studyPlan(S: State, t: number, km: TopicStat[], rd: Readiness, cfg: AnalyticsConfig = ANALYTICS, simDay = false): PlanItem[] {
  const P = cfg.plan;
  const items: PlanItem[] = [];
  const w = (s: number) => km[s].quota / EXAM.n;

  /* 1. Ripassi in scadenza secondo Leitner */
  const due = dueIds(S, t).length;
  if (due)
    items.push({
      key: "rev",
      priority: 70 + Math.min(20, due / 10),
      title: `Fai ${due === 1 ? "il ripasso" : `i ${due} ripassi`} in scadenza`,
      why: "Il sistema di ripasso li ha programmati per oggi o per giorni già passati: sono le domande che stai per dimenticare.",
      action: { kind: "rev" },
    });

  /* 2. Materie critiche o da consolidare, pesate per quanto valgono nella prova */
  for (const k of km) {
    if (k.level === null || (k.livello !== "Critico" && k.livello !== "Da consolidare")) continue;
    const gap = Math.max(0, P.targetLevel - k.level);
    const ids = CARDS.filter((q) => q.s === k.s && S.p[q.id] && S.p[q.id][0] <= 2)
      .sort((a, b) => S.p[a.id][0] - S.p[b.id][0] || S.p[b.id][3] - S.p[a.id][3])
      .map((q) => q.id);
    const more = CURR.filter((id) => QI.get(id)!.s === k.s && !S.p[id]);
    const list = [...ids, ...more].slice(0, P.drillSize);
    if (!list.length) continue;
    items.push({
      key: `cons-${k.s}`,
      s: k.s,
      priority: gap * w(k.s) * 4 + (k.livello === "Critico" ? 10 : 0),
      title: `Consolida ${k.name}`,
      why: `Livello stimato ${Math.round(k.level)}/100 (${k.livello.toLowerCase()}); all'esame vale ${k.quota} domande su ${EXAM.n}.`,
      action: { kind: "drill", ids: list, label: `Consolida ${k.name}` },
    });
  }

  /* 3. Domande sbagliate più volte, raggruppate per materia */
  const rep = km.map(() => [] as number[]);
  for (const [id, e] of Object.entries(S.p)) if (e[3] >= 2 && e[0] <= 2) rep[QI.get(+id)!.s].push(+id);
  rep.forEach((ids, s) => {
    if (ids.length < 3) return;
    ids.sort((a, b) => S.p[b][3] - S.p[b][2] - (S.p[a][3] - S.p[a][2]));
    items.push({
      key: `rep-${s}`,
      s,
      priority: Math.min(60, ids.length * w(s) * 3 + 5),
      title: `Ripeti le ${ids.length} domande di ${km[s].name} sbagliate più volte`,
      why: "Sono gli errori che si ripetono: allenarle conta come ripasso e le fa salire di livello quando le azzecchi.",
      action: { kind: "drill", ids: ids.slice(0, P.drillSize), label: `Errori ripetuti: ${km[s].name}` },
    });
  });

  /* 4. Materie poco esercitate o con stima ancora incerta */
  for (const k of km) {
    const share = k.seen / k.cards;
    const wide = k.low !== null && k.high !== null && k.high - k.low > P.wideInterval;
    if (share >= P.lowCoverage && !wide) continue;
    const unseen = CURR.filter((id) => QI.get(id)!.s === k.s && !S.p[id]);
    const list = (unseen.length ? unseen : CARDS.filter((q) => q.s === k.s).map((q) => q.id)).slice(0, P.drillSize);
    items.push({
      key: `cov-${k.s}`,
      s: k.s,
      priority: share < P.lowCoverage ? (1 - share) * w(k.s) * 100 : 8 * w(k.s) * 10,
      title: share < P.lowCoverage ? `Esercitati su ${k.name}` : `Misura meglio ${k.name}`,
      why:
        share < P.lowCoverage
          ? `Hai visto ${k.seen} domande su ${k.cards} (${Math.round(share * 100)}%).`
          : `La stima è ancora incerta (tra ${Math.round(k.low!)} e ${Math.round(k.high!)}): servono più risposte.`,
      action: { kind: "drill", ids: list, label: `Esercitati su ${k.name}` },
    });
  }

  /* 5. Simulazione completa */
  const sims = S.sims.length;
  const lastD = sims ? Math.max(...S.sims.map((s) => s.d)) : null;
  const tempo = rd.dims.find((d) => d.key === "time");
  const tempoBasso = tempo?.value != null && tempo.value < 70;
  let simPr = 0;
  let simWhy = "";
  if (sims < cfg.probability.minSims) {
    simPr = 65;
    simWhy = `Ne servono almeno ${cfg.probability.minSims} per stimare la probabilità di superamento: finora ${sims}.`;
  } else if (simDay && lastD !== t) {
    simPr = 55;
    simWhy = "Oggi è giorno di simulazione secondo le fasi di studio.";
  } else if (lastD !== null && t - lastD >= P.simEveryDays) {
    simPr = 45;
    simWhy = `L'ultima è di ${t - lastD} giorni fa: una nuova prova aggiorna la stima.`;
  } else if (tempoBasso) {
    simPr = 40;
    simWhy = "Nelle ultime prove il tempo è stato stretto: allenati a chiudere entro 75 minuti.";
  }
  if (simPr) {
    if (tempoBasso && !simWhy.includes("tempo")) simWhy += " Cura anche i tempi: nelle ultime prove sono stati stretti.";
    items.push({ key: "sim", priority: simPr, title: "Fai una nuova simulazione completa", why: simWhy, action: { kind: "sim" } });
  }

  /* Ordine per priorità, al massimo due attività per materia e due dello stesso tipo */
  items.sort((a, b) => b.priority - a.priority);
  const per = new Map<number, number>();
  const kind = new Map<string, number>();
  const out: PlanItem[] = [];
  for (const it of items) {
    const k = it.key.split("-")[0];
    if ((kind.get(k) || 0) >= P.maxPerKind) continue;
    kind.set(k, (kind.get(k) || 0) + 1);
    if (it.s !== undefined) {
      const n = per.get(it.s) || 0;
      if (n >= 2) continue;
      per.set(it.s, n + 1);
    }
    out.push(it);
    if (out.length >= P.maxItems) break;
  }
  return out;
}
