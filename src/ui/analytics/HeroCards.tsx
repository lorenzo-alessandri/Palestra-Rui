import { readinessBand, type ProbabilityResult, type Readiness } from "../../core/analytics";
import { num } from "../../core/dates";
import { Bolla } from "../Bolla";
import { cx } from "../cx";

const pct = (x: number) => `${Math.round(x)}%`;
/* Una probabilità molto vicina a 0 o a 100 non va arrotondata a una certezza */
const pctProb = (x: number) => (x > 99.5 ? "oltre il 99%" : x < 0.5 ? "meno dell'1%" : pct(x));

export function ReadinessCard({ r }: { r: Readiness }) {
  const ndim = r.dims.filter((d) => d.available).length;
  return (
    <div className="min-w-0">
      <h2 className="m-0 text-[15px] font-semibold">Exam Readiness Score</h2>
      {r.score === null ? (
        <>
          <p className="tnum m-0 mt-2 text-[44px] font-semibold leading-none text-mut">–</p>
          <p className="mb-0 mt-3 max-w-[40ch] text-[15px] text-mut">{r.hiddenReason}</p>
        </>
      ) : (
        <>
          <p className="tnum m-0 mt-2 text-[72px] font-semibold leading-none tracking-[-0.03em]" aria-label={`${r.score} su 100`}>
            {r.score}
            <span className="text-[21px] font-normal tracking-normal text-mut">/100</span>
          </p>
          <p className="m-0 mt-2 text-[17px] font-semibold">{readinessBand(r.score)}</p>
          <p className="mb-0 mt-1 text-[13px] text-mut">
            Indice interno di preparazione, non una probabilità. Calcolato su {ndim} indicatori su 6 ({pct(r.coverage * 100)} del peso), affidabilità dei dati{" "}
            <strong className={cx("font-semibold", r.reliability === "alta" ? "text-ok" : r.reliability === "media" ? "text-ink" : "text-amb")}>{r.reliability}</strong>.
          </p>
        </>
      )}
    </div>
  );
}

export function ProbabilityCard({ p, loading }: { p: ProbabilityResult | null; loading: boolean }) {
  return (
    <div className="min-w-0">
      <h2 className="m-0 text-[15px] font-semibold">Probabilità stimata di superare una simulazione</h2>
      {loading || !p ? (
        <p className="mb-0 mt-3 text-[15px] text-mut" role="status">
          Calcolo delle prove virtuali in corso…
        </p>
      ) : !p.available ? (
        <>
          <p className="mb-0 mt-3 max-w-[48ch] text-[15px]">
            Non abbiamo ancora dati sufficienti per stimare in modo attendibile la probabilità di superamento. Continua ad allenarti e completa altre
            simulazioni.
          </p>
          <ul className="m-0 mt-3 flex list-none flex-col gap-2 p-0">
            {p.requirements.map((q) => (
              <li key={q.label} className="flex items-center gap-2.5 text-[15px]">
                <Bolla size={18} stato={q.ok ? "giusta" : "vuota"} />
                <span className={q.ok ? "text-ink" : "text-mut"}>
                  {q.label}:{" "}
                  <strong className="tnum font-semibold text-ink">
                    {q.format === "percent" ? `${pct(q.have * 100)} su ${pct(q.need * 100)}` : `${num(q.have)} su ${num(q.need)}`}
                  </strong>
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <p className="tnum m-0 mt-2 text-[72px] font-semibold leading-none tracking-[-0.03em]">
            {p.probability! > 99.5 ? ">99" : p.probability! < 0.5 ? "<1" : Math.round(p.probability!)}
            <span className="text-[21px] font-normal tracking-normal text-mut">%</span>
          </p>
          <p className="tnum m-0 mt-2 text-[17px] font-semibold">
            Intervallo di incertezza: tra {pctProb(p.low!)} e {pctProb(p.high!)}
          </p>
          <p className="mb-0 mt-1 text-[13px] text-mut">
            Quota di {num(p.exams!)} prove virtuali con almeno 60/100, simulate dalle tue risposte in simulazione. L'intervallo (al 90%) tiene conto di quanto
            sono ancora incerte le stime. È una stima statistica, non una garanzia del risultato all'esame.
          </p>
        </>
      )}
    </div>
  );
}
