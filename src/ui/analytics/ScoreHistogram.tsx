import { num } from "../../core/dates";
import type { ProbabilityResult } from "../../core/analytics";
import { useWidth } from "./useWidth";

/* Distribuzione dei punteggi delle prove virtuali, a gruppi di 2 punti, con la soglia a 60 */
export function ScoreHistogram({ p }: { p: ProbabilityResult }) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const H = 170;
  const m = { l: 6, r: 6, t: 18, b: 22 };
  const bins: number[] = [];
  for (let i = 0; i <= 100; i += 2) bins.push((p.histogram![i] || 0) + (i < 100 ? p.histogram![i + 1] || 0 : 0));
  const max = Math.max(...bins);
  const bw = (W - m.l - m.r) / bins.length;
  const x = (score: number) => m.l + (score / 2) * bw;
  const sotto = 100 - p.probability!;
  return (
    <div ref={ref}>
      <svg width={W} height={H} role="img" aria-label={`Distribuzione dei punteggi di ${p.exams} prove virtuali; ${Math.round(p.probability!)}% sopra la soglia di 60`} className="block">
        {bins.map((v, i) => {
          const h = max ? (v / max) * (H - m.t - m.b) : 0;
          return (
            <rect
              key={i}
              x={m.l + i * bw + 0.5}
              y={H - m.b - h}
              width={Math.max(1, bw - 1)}
              height={h}
              rx={1}
              fill={i * 2 >= 60 ? "var(--ok)" : "var(--ko)"}
              opacity={i * 2 >= 60 ? 0.9 : 0.55}
            />
          );
        })}
        <line x1={x(60)} x2={x(60)} y1={4} y2={H - m.b} stroke="var(--ink)" strokeDasharray="4 3" />
        <text x={x(60) + 5} y={13} fontSize={12} fill="var(--ink)" fontWeight={600}>
          60, idoneità
        </text>
        <line x1={m.l} x2={W - m.r} y1={H - m.b} y2={H - m.b} stroke="var(--riga)" />
        {[0, 20, 40, 60, 80, 100].map((v) => (
          <text key={v} x={Math.min(W - m.r, Math.max(m.l, x(v)))} y={H - 6} fontSize={11} fill="var(--mut)" textAnchor={v === 0 ? "start" : v === 100 ? "end" : "middle"} className="tnum">
            {v}
          </text>
        ))}
      </svg>
      <p className="tnum mb-0 mt-3 max-w-[68ch] text-[15px]">
        <strong className="font-semibold text-ok">{num(Math.round((p.probability! / 100) * p.exams!))}</strong> prove virtuali su {num(p.exams!)} superate (
        {Math.round(p.probability!)}%), <strong className="font-semibold text-ko">{num(Math.round((sotto / 100) * p.exams!))}</strong> sotto la soglia.
        Punteggio tipico {p.median}/100; 8 prove su 10 tra {p.p10} e {p.p90}.
      </p>
    </div>
  );
}
