import type { Livello, TopicStat } from "../../core/analytics";
import { num } from "../../core/dates";
import { cx } from "../cx";

const TONO: Record<Livello, string> = {
  Eccellente: "bg-ok-soft text-ok",
  Buono: "bg-ok-soft text-ok",
  "Da consolidare": "bg-amb-soft text-amb",
  Critico: "bg-ko-soft text-ko",
  "Dati insufficienti": "bg-carta text-mut",
};
const pct = (x: number | null) => (x === null ? "–" : `${Math.round(x * 100)}%`);

function Spark({ v }: { v: number[] }) {
  if (v.length < 3) return null;
  const W = 56;
  const H = 16;
  const lo = Math.min(-10, ...v);
  const hi = Math.max(100, ...v);
  const pts = v.map((y, i) => `${(i / (v.length - 1)) * W},${H - ((y - lo) / (hi - lo)) * H}`).join(" ");
  return (
    <svg width={W} height={H} aria-hidden="true" className="inline-block align-middle">
      <polyline points={pts} fill="none" stroke="var(--blu)" strokeWidth={1.5} strokeLinejoin="round" />
    </svg>
  );
}

export function KnowledgeMap({ km }: { km: TopicStat[] }) {
  return (
    <div>
      <ul className="m-0 flex list-none flex-col p-0">
        {km.map((k) => {
          const debole = k.livello === "Critico" || k.livello === "Da consolidare";
          return (
            <li key={k.s} className={cx("border-t border-riga py-3.5 first:border-t-0 first:pt-0", debole && "")}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <span className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                  <span className="text-[15px] font-semibold">{k.name}</span>
                  <span className={cx("rounded-[4px] px-1.5 py-px text-[12px] font-semibold", TONO[k.livello])}>{k.livello}</span>
                </span>
                <span className="tnum text-[13px] text-mut">
                  {k.level === null ? (
                    "livello non stimabile"
                  ) : (
                    <>
                      livello <strong className={cx("text-[15px] font-semibold", debole ? (k.livello === "Critico" ? "text-ko" : "text-amb") : "text-ink")}>{Math.round(k.level)}</strong>
                      /100, tra {Math.round(k.low!)} e {Math.round(k.high!)}
                    </>
                  )}
                </span>
              </div>
              <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-riga" role="img" aria-label={`${k.name}: ${pct(k.pc)} giuste, ${pct(k.pw)} sbagliate, ${pct(k.po)} non date`}>
                {k.pc !== null && (
                  <>
                    <div className="h-full bg-ok" style={{ width: `${k.pc * 100}%` }} />
                    <div className="h-full bg-ko" style={{ width: `${k.pw! * 100}%` }} />
                    <div className="h-full bg-amb" style={{ width: `${k.po! * 100}%` }} />
                  </>
                )}
              </div>
              <p className="tnum m-0 mt-1.5 flex flex-wrap gap-x-3 text-[13px] text-mut">
                <span>
                  {num(k.answers)} risposte, {k.seen} domande viste su {k.cards}
                </span>
                {k.pc !== null && (
                  <span>
                    giuste {pct(k.pc)}, sbagliate {pct(k.pw)}, non date {pct(k.po)}
                  </span>
                )}
                {k.trend !== null && (
                  <span className={k.trend > 2 ? "text-ok" : k.trend < -2 ? "text-ko" : ""}>
                    in simulazione {k.trend > 0 ? "+" : k.trend < 0 ? "−" : "±"}
                    {Math.abs(Math.round(k.trend))} punti <Spark v={k.series} />
                  </span>
                )}
              </p>
            </li>
          );
        })}
      </ul>
      <ul className="m-0 mt-3 flex list-none flex-wrap gap-x-5 gap-y-1 p-0 text-[13px] text-mut">
        <li className="flex items-center gap-1.5">
          <i className="block h-2.5 w-2.5 rounded-full bg-ok" /> giuste
        </li>
        <li className="flex items-center gap-1.5">
          <i className="block h-2.5 w-2.5 rounded-full bg-ko" /> sbagliate (in Studio anche «Non lo so»)
        </li>
        <li className="flex items-center gap-1.5">
          <i className="block h-2.5 w-2.5 rounded-full bg-amb" /> lasciate in bianco in simulazione
        </li>
      </ul>
    </div>
  );
}
