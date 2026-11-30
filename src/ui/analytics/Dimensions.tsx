import type { Dimension } from "../../core/analytics";

/* Le sei dimensioni del Readiness Score: valore, peso e cosa c'è dietro, oppure perché non sono ancora valutabili */
export function Dimensions({ dims }: { dims: Dimension[] }) {
  const wsum = dims.filter((d) => d.available).reduce((a, d) => a + d.weight, 0);
  return (
    <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
      {dims.map((d) => (
        <li key={d.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1">
          <span className="text-[15px]">{d.label}</span>
          <span className="tnum text-right text-[13px] text-mut">
            {d.available ? (
              <>
                <strong className="text-[15px] font-semibold text-ink">{Math.round(d.value!)}</strong> peso {Math.round((d.weight / wsum) * 100)}%
              </>
            ) : (
              "non ancora valutabile"
            )}
          </span>
          <div className="col-span-2 h-1.5 overflow-hidden rounded-full bg-riga" aria-hidden="true">
            {d.available && <div className="h-full rounded-full bg-blu" style={{ width: `${d.value}%` }} />}
          </div>
          <span className="col-span-2 text-[13px] text-mut">{d.detail}</span>
        </li>
      ))}
    </ul>
  );
}
