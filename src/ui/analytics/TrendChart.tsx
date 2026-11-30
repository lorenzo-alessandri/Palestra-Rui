import { fd } from "../../core/dates";
import type { Punto } from "../../core/analytics";
import { useWidth } from "./useWidth";

interface Serie {
  name: string;
  color: string;
  points: Punto[];
  dots?: boolean;
  dash?: string;
}

/* Andamento nel tempo su scala 0–100, con la soglia di idoneità */
export function TrendChart({ series, t }: { series: Serie[]; t: number }) {
  const [ref, W] = useWidth<HTMLDivElement>();
  const H = 200;
  const m = { l: 28, r: 10, t: 10, b: 24 };
  const all = series.flatMap((s) => s.points);
  if (!all.length) return null;
  const d0 = Math.min(t - 14, ...all.map((p) => p.d));
  const d1 = t;
  const x = (d: number) => m.l + ((d - d0) / Math.max(1, d1 - d0)) * (W - m.l - m.r);
  const y = (v: number) => m.t + (1 - v / 100) * (H - m.t - m.b);
  const ticks = [d0, Math.round((d0 + d1) / 2), d1];
  return (
    <div ref={ref}>
      <svg width={W} height={H} role="img" aria-label="Andamento nel tempo di readiness, simulazioni e accuratezza" className="block">
        {[0, 20, 40, 80, 100].map((v) => (
          <g key={v}>
            <line x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} stroke="var(--riga)" strokeWidth={1} />
            <text x={m.l - 6} y={y(v) + 4} textAnchor="end" fontSize={11} fill="var(--mut)" className="tnum">
              {v}
            </text>
          </g>
        ))}
        <line x1={m.l} x2={W - m.r} y1={y(60)} y2={y(60)} stroke="var(--mut)" strokeDasharray="4 4" />
        <text x={m.l - 6} y={y(60) + 4} textAnchor="end" fontSize={11} fill="var(--ink)" fontWeight={600} className="tnum">
          60
        </text>
        {ticks.map((d, i) => (
          <text key={d} x={x(d)} y={H - 6} fontSize={11} fill="var(--mut)" textAnchor={i === 0 ? "start" : i === 2 ? "end" : "middle"}>
            {fd(d)}
          </text>
        ))}
        {series.map((s) =>
          s.points.length ? (
            <g key={s.name}>
              <polyline
                points={s.points.map((p) => `${x(p.d)},${y(p.v)}`).join(" ")}
                fill="none"
                stroke={s.color}
                strokeWidth={2}
                strokeDasharray={s.dash}
                strokeLinejoin="round"
              />
              {s.dots &&
                s.points.map((p, i) => (
                  <circle key={i} cx={x(p.d)} cy={y(p.v)} r={3.5} fill="var(--foglio)" stroke={s.color} strokeWidth={2}>
                    <title>{`${fd(p.d)}: ${Math.round(p.v)}`}</title>
                  </circle>
                ))}
            </g>
          ) : null,
        )}
      </svg>
      <ul className="m-0 mt-2 flex list-none flex-wrap gap-x-5 gap-y-1 p-0 text-[13px] text-mut">
        {series
          .filter((s) => s.points.length)
          .map((s) => (
            <li key={s.name} className="flex items-center gap-1.5">
              <svg width="18" height="8" aria-hidden="true">
                <line x1="0" x2="18" y1="4" y2="4" stroke={s.color} strokeWidth="2" strokeDasharray={s.dash} />
              </svg>
              {s.name}
            </li>
          ))}
        <li className="flex items-center gap-1.5">
          <svg width="18" height="8" aria-hidden="true">
            <line x1="0" x2="18" y1="4" y2="4" stroke="var(--mut)" strokeWidth="1" strokeDasharray="4 4" />
          </svg>
          soglia di idoneità
        </li>
      </ul>
    </div>
  );
}
