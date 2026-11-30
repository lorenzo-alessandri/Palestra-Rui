import { useEffect, useMemo, useState } from "react";
import {
  ANALYTICS,
  compareSims,
  computeReadiness,
  estimateProbability,
  knowledgeMap,
  overview,
  readinessBand,
  readinessSeries,
  simSeries,
  studyPlan,
  weeklyAccuracy,
  type PlanItem,
  type ProbabilityResult,
} from "../core/analytics";
import { fd, num, today } from "../core/dates";
import { EXAM } from "../core/exam";
import { makePlan, simDay } from "../core/plan";
import type { Tab } from "../shell/nav";
import { session } from "../store/session";
import { store, useS } from "../store/store";
import { Button } from "../ui/Button";
import { Foglio } from "../ui/Foglio";
import { Dimensions } from "../ui/analytics/Dimensions";
import { ProbabilityCard, ReadinessCard } from "../ui/analytics/HeroCards";
import { KnowledgeMap } from "../ui/analytics/KnowledgeMap";
import { ScoreHistogram } from "../ui/analytics/ScoreHistogram";
import { StudyPlan } from "../ui/analytics/StudyPlan";
import { TrendChart } from "../ui/analytics/TrendChart";

const P = ANALYTICS.probability;

export function ExamIntelligence({ go }: { go: (t: Tab) => void }) {
  const S = useS();
  const t = today();
  const plan = makePlan(S.cfg.exam, S.cfg.since);

  const rd = useMemo(() => computeReadiness(S, t), [S, t]);
  const km = useMemo(() => knowledgeMap(S), [S.p, S.sims]);
  const items = useMemo(() => studyPlan(S, t, km, rd, ANALYTICS, !!plan && simDay(plan, t)), [S, t, km, rd, plan]);
  const ov = useMemo(() => overview(S), [S.p, S.sims]);
  const cmp = useMemo(() => compareSims(S), [S.sims]);

  /* Le 10.000 prove virtuali girano subito dopo il disegno della pagina, per non bloccarla */
  const [prob, setProb] = useState<ProbabilityResult | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    setLoading(true);
    const h = setTimeout(() => {
      setProb(estimateProbability(store.get(), t));
      setLoading(false);
    }, 20);
    return () => clearTimeout(h);
  }, [S.sims, S.p, t]);

  const act = (it: PlanItem) => {
    const a = it.action;
    if (a.kind === "sim") return go("simulazione");
    if (a.kind === "rev") {
      if (session.startDaily("rev")) go("studio");
      return;
    }
    if (session.startDrill(a.ids, a.label)) go("studio");
  };

  const giorni = plan ? plan.exam - t : null;

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="m-0 text-[28px] font-semibold leading-tight tracking-[-0.01em]">RUI Exam Intelligence</h1>
        <p className="m-0 mt-1 max-w-[68ch] text-mut">
          Quanto sei preparato oggi, quanto è probabile superare una prova e cosa studiare adesso. Tutto calcolato dai tuoi progressi, su questo dispositivo.
        </p>
      </header>

      {/* A. Readiness e probabilità */}
      <Foglio>
        <div className="grid gap-6 md:grid-cols-2 md:gap-8">
          <ReadinessCard r={rd} />
          <div className="border-t border-riga pt-5 md:border-l md:border-t-0 md:pl-8 md:pt-0">
            <ProbabilityCard p={prob} loading={loading} />
          </div>
        </div>
        <p className="tnum mb-0 mt-5 border-t border-riga pt-3 text-[13px] text-mut">
          {num(ov.sims)} simulazioni complete, {num(ov.answers)} risposte registrate
          {giorni !== null && giorni >= 0 && `, ${giorni === 0 ? "esame oggi" : giorni === 1 ? "1 giorno all'esame" : `${giorni} giorni all'esame`}`}.
        </p>
      </Foglio>

      <Foglio title="Come si compone il Readiness Score" aside="pesi ricalcolati sui soli indicatori valutabili">
        <Dimensions dims={rd.dims} />
      </Foglio>

      {/* E. Piano di studio */}
      <Foglio title="Piano di studio" aside="in ordine di priorità">
        <StudyPlan items={items} onAct={act} />
      </Foglio>

      {/* B + evoluzione */}
      <Foglio title="Andamento">
        <dl className="m-0 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[
            [ov.accuracy === null ? "–" : `${Math.round(ov.accuracy * 100)}%`, "accuratezza complessiva"],
            [ov.last5 === null ? "–" : String(Math.round(ov.last5)), "media ultime 5 simulazioni"],
            [ov.best === null ? "–" : String(ov.best), "miglior simulazione"],
            [rd.score === null ? "–" : String(rd.score), "Readiness Score oggi"],
          ].map(([v, l]) => (
            <div key={l} className="rounded-tasto border border-riga px-3.5 py-3">
              <dd className="tnum m-0 text-[28px] font-semibold leading-none">{v}</dd>
              <dt className="mt-1.5 text-[13px] leading-snug text-mut">{l}</dt>
            </div>
          ))}
        </dl>
        {ov.sims + readinessSeries(S).length > 0 ? (
          <div className="mt-5">
            <TrendChart
              t={t}
              series={[
                { name: "punteggio delle simulazioni", color: "var(--blu)", points: simSeries(S), dots: true },
                { name: "Readiness Score", color: "var(--ok)", points: readinessSeries(S) },
                { name: "accuratezza settimanale", color: "var(--amb)", points: weeklyAccuracy(S, t), dash: "5 4" },
              ]}
            />
          </div>
        ) : (
          <p className="mb-0 mt-4 text-[13px] text-mut">Il grafico compare dopo la prima simulazione o il primo giorno con il Readiness Score.</p>
        )}
        {cmp ? (
          <p className="tnum mb-0 mt-4 max-w-[68ch] text-[15px]">
            Ultime {cmp.last.n} simulazioni: media <strong className="font-semibold">{Math.round(cmp.last.mean)}</strong>, il{" "}
            {Math.round(cmp.last.acc * 100)}% di risposte giuste. Le {cmp.prev.n} precedenti: media {Math.round(cmp.prev.mean)}, il{" "}
            {Math.round(cmp.prev.acc * 100)}%.{" "}
            <strong className={cmp.delta > 1 ? "font-semibold text-ok" : cmp.delta < -1 ? "font-semibold text-ko" : "font-semibold"}>
              {cmp.delta > 1 ? `In crescita di ${Math.round(cmp.delta)} punti.` : cmp.delta < -1 ? `In calo di ${Math.round(-cmp.delta)} punti.` : "Stabile."}
            </strong>
          </p>
        ) : (
          <p className="mb-0 mt-4 text-[13px] text-mut">Il confronto tra le ultime 5 simulazioni e le precedenti compare dalla sesta simulazione.</p>
        )}
      </Foglio>

      {/* C. Mappa delle conoscenze */}
      <Foglio title="Mappa delle conoscenze" aside="livello = punteggio atteso per domanda">
        <KnowledgeMap km={km} />
      </Foglio>

      {/* D. Distribuzione Monte Carlo */}
      {prob?.available && (
        <Foglio title="Le prove virtuali" aside={`${num(prob.exams!)} simulazioni Monte Carlo`}>
          <ScoreHistogram p={prob} />
        </Foglio>
      )}

      {/* F. Verso l'esame */}
      <Foglio title="Verso l'esame">
        {plan && giorni !== null ? (
          <>
            <p className="tnum m-0 text-[21px] font-semibold">
              {giorni > 1 ? `Mancano ${giorni} giorni` : giorni === 1 ? "Manca 1 giorno" : giorni === 0 ? "L'esame è oggi" : "Esame concluso"}
              <span className="text-[15px] font-normal text-mut"> ({fd(plan.exam, { weekday: "long", month: "long" })})</span>
            </p>
            <p className="mb-0 mt-1 text-[15px]">
              {rd.score === null ? "Preparazione non ancora valutabile." : `Preparazione: ${readinessBand(rd.score).toLowerCase()} (${rd.score}/100).`}
            </p>
            {items.length > 0 && (
              <>
                <p className="mb-2 mt-4 text-[13px] font-semibold text-mut">Le priorità di adesso</p>
                <StudyPlan items={items} onAct={act} limit={3} />
              </>
            )}
          </>
        ) : (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="m-0 text-[15px] text-mut">Nessuna data d'esame impostata. Con la data vedi qui i giorni mancanti e le priorità.</p>
            <Button small onClick={() => go("oggi")}>
              Imposta la data in Oggi
            </Button>
          </div>
        )}
      </Foglio>

      <Foglio title="Come funziona la stima">
        <div className="flex max-w-[68ch] flex-col gap-3 text-[15px] [&_strong]:font-semibold">
          <p className="m-0">
            <strong>Readiness Score.</strong> Media pesata di sei indicatori: simulazioni (35%), accuratezza (20%), stabilità (15%), preparazione per argomento
            (15%), gestione del tempo (10%) ed errori ricorrenti (5%). Un indicatore senza dati non vale né zero né cento: resta fuori, e il suo peso si divide tra
            gli altri. Sotto {ANALYTICS.readiness.minAnswers} risposte il punteggio non viene mostrato.
          </p>
          <p className="m-0">
            <strong>Probabilità.</strong> Un modello bayesiano stima, per ogni materia, la probabilità di rispondere giusto, sbagliato o lasciare in bianco,
            partendo dalle risposte date in simulazione (le più recenti pesano di più: dopo {P.halfLifeDays} giorni contano la metà). Le materie con poche
            risposte vengono avvicinate alla tua media complessiva. Poi si simulano {num(P.draws * P.examsPerDraw)} prove da {EXAM.n} quesiti, con la stessa
            ripartizione per materia della simulazione, e si conta quante arrivano a {EXAM.pass}/100. L'intervallo di incertezza nasce dal ripetere il calcolo
            con {num(P.draws)} stime diverse dei parametri, compatibili con i tuoi dati.
          </p>
          <p className="m-0">
            <strong>Quando compare.</strong> Servono almeno {P.minSims} simulazioni, {P.minAnswers} risposte e il {Math.round(P.minTopicCoverage * 100)}% delle
            materie esercitate (almeno il {Math.round(P.topicSeenShare * 100)}% delle domande viste). È un modello statistico, non un'intelligenza artificiale:
            stima l'esito di una simulazione futura, non garantisce il risultato all'esame vero.
          </p>
          <p className="m-0 text-[13px] text-mut">I calcoli avvengono nel browser. Nessuna risposta, punteggio o statistica lascia il dispositivo.</p>
        </div>
      </Foglio>
    </div>
  );
}
