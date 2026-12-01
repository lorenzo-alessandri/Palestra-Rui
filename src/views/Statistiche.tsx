/* Statistiche del sito, visibili solo al gestore. Numeri aggregati di tutti gli account, mai il singolo utente. */
import { useCallback, useEffect, useState } from "react";
import { fd, num, today } from "../core/dates";
import { EXAM } from "../core/exam";
import { riassumi, type StatRaw, type Statistiche as St } from "../core/statistiche";
import type { Tab } from "../shell/nav";
import { gestore, useCloud } from "../store/cloud";
import { Button } from "../ui/Button";
import { cx } from "../ui/cx";
import { Foglio } from "../ui/Foglio";

const pct = (x: number | null) => (x === null ? "–" : `${Math.round(x * 100)}%`);
const uno = (x: number | null) => (x === null ? "–" : x.toFixed(1).replace(".", ","));

function Cifra({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="min-w-0 rounded-foglio border border-riga bg-foglio p-4">
      <p className="m-0 text-[13px] text-mut">{label}</p>
      <p className="tnum m-0 mt-1 text-[34px] font-semibold leading-none tracking-[-0.02em]">{value}</p>
      <p className="mb-0 mt-2 text-[13px] text-mut">{note}</p>
    </div>
  );
}

/* Barra orizzontale con etichetta e valore */
function Riga({ label, value, frac, tone = "blu" }: { label: string; value: string; frac: number; tone?: "blu" | "ko" | "ok" }) {
  return (
    <li className="grid grid-cols-[minmax(0,9.5rem)_1fr_auto] items-center gap-3 text-[15px]">
      <span className="truncate">{label}</span>
      <span className="h-2.5 overflow-hidden rounded-full bg-riga/60">
        <span className={cx("block h-full rounded-full", tone === "ko" ? "bg-ko" : tone === "ok" ? "bg-ok" : "bg-blu")} style={{ width: `${Math.max(0, Math.min(1, frac)) * 100}%` }} />
      </span>
      <span className="tnum w-14 text-right font-semibold">{value}</span>
    </li>
  );
}

function Attivita({ s }: { s: St }) {
  const max = Math.max(1, ...s.giorni.map((g) => g.risposte));
  return (
    <>
      <div className="flex h-32 items-end gap-[3px] border-b border-riga" role="img" aria-label={`Risposte date ogni giorno negli ultimi 30 giorni, in tutto ${num(s.risposte30)}`}>
        {s.giorni.map((g) => (
          <div
            key={g.d}
            title={`${fd(g.d)}: ${num(g.risposte)} risposte da ${g.utenti} ${g.utenti === 1 ? "utente" : "utenti"}`}
            className={cx("flex-1 rounded-t-[2px]", g.risposte ? "bg-blu" : "bg-riga")}
            style={{ height: g.risposte ? `${Math.max(4, (g.risposte / max) * 100)}%` : "2px" }}
          />
        ))}
      </div>
      <div className="tnum mt-1.5 flex justify-between text-[12px] text-mut">
        <span>{fd(s.giorni[0].d)}</span>
        <span>oggi</span>
      </div>
    </>
  );
}

function Settimane({ s }: { s: St }) {
  if (!s.simSettimane.length) return <p className="m-0 text-mut">Nessuna simulazione completata finora.</p>;
  return (
    <>
      <div className="relative mr-7 flex h-28 items-end gap-1.5 border-b border-riga" role="img" aria-label="Punteggio medio delle simulazioni per settimana; la soglia di idoneità è 60">
        <div className="pointer-events-none absolute -right-7 left-0 border-t border-dashed border-mut" style={{ bottom: `${EXAM.pass}%` }}>
          <span className="tnum absolute -top-[9px] right-0 bg-foglio pl-1 text-[12px] leading-[18px] text-mut">{EXAM.pass}</span>
        </div>
        {s.simSettimane.map((w) => (
          <div
            key={w.d}
            title={`Settimana del ${fd(w.d)}: ${w.n} ${w.n === 1 ? "simulazione" : "simulazioni"}, media ${uno(w.media)}`}
            className={cx("max-w-10 flex-1 rounded-t-[2px]", w.media >= EXAM.pass ? "bg-ok" : "bg-ko")}
            style={{ height: `${Math.max(3, w.media)}%` }}
          />
        ))}
      </div>
      <p className="mb-0 mt-2 text-[13px] text-mut">Una barra per settimana, dal lunedì; passa il mouse o tieni premuto per i dettagli.</p>
    </>
  );
}

export function Statistiche({ go }: { go: (t: Tab) => void }) {
  const C = useCloud();
  const [dati, setDati] = useState<St | null>(null);
  const [stato, setStato] = useState<"carico" | "pronto" | "negato" | "errore">("carico");

  const carica = useCallback(async () => {
    setStato("carico");
    try {
      if (!(await gestore.isAdmin())) return setStato("negato");
      setDati(riassumi((await gestore.stats()) as StatRaw, today()));
      setStato("pronto");
    } catch {
      setStato("errore");
    }
  }, []);

  useEffect(() => {
    if (C.user) void carica();
    else setStato("negato");
  }, [C.user, carica]);

  const testa = (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="m-0 text-[28px] font-semibold leading-tight tracking-[-0.01em]">Statistiche del sito</h1>
        <p className="m-0 mt-1 max-w-[68ch] text-mut">
          Numeri di tutti gli account, sempre aggregati. Chi usa la palestra senza account non compare.
          {dati && ` Aggiornate alle ${dati.generato.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })}.`}
        </p>
      </div>
      {stato === "pronto" && <Button onClick={() => void carica()}>Aggiorna</Button>}
    </header>
  );

  if (stato !== "pronto" || !dati)
    return (
      <div className="flex flex-col gap-5">
        {testa}
        <Foglio>
          <p className="m-0" role="status">
            {stato === "carico"
              ? "Carico le statistiche…"
              : stato === "negato"
                ? "Questa pagina è riservata al gestore del sito. Accedi con l'account del gestore."
                : "Non sono riuscito a caricare le statistiche. Controlla la connessione e riprova."}
          </p>
          <div className="mt-4 flex gap-2.5">
            {stato === "errore" && <Button onClick={() => void carica()}>Riprova</Button>}
            {stato === "negato" && <Button onClick={() => go("account")}>Vai all'account</Button>}
          </div>
        </Foglio>
      </div>
    );

  const s = dati;
  const maxVista = Math.max(1, ...s.fasceViste.map((f) => f.n));
  const pochi = s.conProgressi < 10;

  return (
    <div className="flex flex-col gap-5">
      {testa}

      {pochi && (
        <p className="m-0 rounded-tasto bg-amb-soft px-4 py-3 text-[15px] text-amb">
          Ci sono ancora pochi account ({s.conProgressi}): percentuali e domande difficili diventano affidabili con qualche decina di utenti.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cifra label="Iscritti" value={num(s.iscritti)} note={`${num(s.nuovi7)} negli ultimi 7 giorni, ${num(s.nuovi30)} in 30`} />
        <Cifra label="Attivi negli ultimi 7 giorni" value={num(s.attivi7)} note={`${num(s.attivi30)} negli ultimi 30 giorni`} />
        <Cifra label="Risposte negli ultimi 30 giorni" value={num(s.risposte30)} note={s.giuste30 === null ? "nessuna risposta" : `${pct(s.giuste30)} giuste`} />
        <Cifra
          label="Simulazioni completate"
          value={num(s.sim.n)}
          note={s.sim.n ? `media ${uno(s.sim.media)}, idonee ${pct(s.sim.idonei)}` : `da ${num(s.sim.utenti)} utenti`}
        />
      </div>

      <Foglio title="Attività degli ultimi 30 giorni" aside={`${num(s.risposte30)} risposte`}>
        <Attivita s={s} />
      </Foglio>

      <div className="grid gap-5 lg:grid-cols-2">
        <Foglio title="Come accedono">
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            <Riga label="Google" value={num(s.google)} frac={s.google / Math.max(1, s.iscritti)} />
            <Riga label="Link via email" value={num(s.email)} frac={s.email / Math.max(1, s.iscritti)} />
          </ul>
        </Foglio>
        <Foglio title="Domande viste per utente" aside={s.visteMediana === null ? undefined : `mediana ${num(s.visteMediana)}`}>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {s.fasceViste.map((f) => (
              <Riga key={f.label} label={f.label} value={num(f.n)} frac={f.n / maxVista} />
            ))}
          </ul>
        </Foglio>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Foglio title="Simulazioni per settimana" aside={`${num(s.sim.ultime30)} negli ultimi 30 giorni`}>
          <Settimane s={s} />
        </Foglio>
        <Foglio title="Errori per materia" aside="su tutte le risposte">
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {s.materie.map((m) => (
              <Riga key={m.nome} label={m.nome} value={pct(m.errore)} frac={m.errore ?? 0} tone="ko" />
            ))}
          </ul>
        </Foglio>
      </div>

      <Foglio title="Le domande più difficili" aside={`viste da almeno ${s.minUtenti} ${s.minUtenti === 1 ? "utente" : "utenti"}`}>
        {s.difficili.length ? (
          <ol className="m-0 flex list-none flex-col p-0">
            {s.difficili.map((d) => (
              <li key={d.id} className="grid grid-cols-[3.5rem_1fr] gap-3 border-t border-riga py-3 first:border-t-0 first:pt-0">
                <span className="tnum text-[21px] font-semibold leading-tight text-ko">{pct(d.errore)}</span>
                <div className="min-w-0">
                  <p className="m-0 line-clamp-3 text-[15px]">{d.testo}</p>
                  <p className="tnum mb-0 mt-1 text-[13px] text-mut">
                    {d.materia}, quesito {d.id}: {num(d.sbagliate)} sbagliate su {num(d.giuste + d.sbagliate)} risposte, {d.utenti}{" "}
                    {d.utenti === 1 ? "utente" : "utenti"}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="m-0 text-mut">
            Ancora nessuna domanda con abbastanza risposte: ne servono almeno 5, da {s.minUtenti} {s.minUtenti === 1 ? "utente" : "utenti"} diversi.
          </p>
        )}
      </Foglio>

      <p className="m-0 max-w-[68ch] text-[13px] text-mut">
        Visibile solo agli indirizzi registrati come gestori nel database. Gli altri utenti non vedono questa pagina e il database non risponde alle loro
        richieste.
      </p>
    </div>
  );
}
