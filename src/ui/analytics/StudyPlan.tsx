import type { PlanItem } from "../../core/analytics";
import { Bolla } from "../Bolla";
import { Button } from "../Button";

export function StudyPlan({ items, onAct, limit }: { items: PlanItem[]; onAct: (it: PlanItem) => void; limit?: number }) {
  const shown = limit ? items.slice(0, limit) : items;
  if (!shown.length) return <p className="m-0 text-mut">Niente di urgente: continua con i ripassi del giorno e una simulazione ogni tanto.</p>;
  return (
    <ol className="m-0 flex list-none flex-col p-0">
      {shown.map((it, i) => (
        <li key={it.key} className="flex gap-3 border-t border-riga py-3.5 first:border-t-0 first:pt-0">
          <Bolla size={26} stato={i === 0 ? "piena" : "vuota"}>
            {i + 1}
          </Bolla>
          <div className="min-w-0 flex-1">
            <p className="m-0 text-[15px] font-semibold">{it.title}</p>
            <p className="m-0 mt-0.5 text-[13px] text-mut">{it.why}</p>
          </div>
          <Button small variant={i === 0 ? "primary" : "secondary"} className="self-center" onClick={() => onAct(it)} aria-label={`Inizia: ${it.title}`}>
            Inizia
          </Button>
        </li>
      ))}
    </ol>
  );
}
