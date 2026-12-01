import { useEffect, useState, type FormEvent } from "react";
import { num } from "../core/dates";
import { seenCount } from "../core/leitner";
import type { Tab } from "../shell/nav";
import { cloud, CONTATTO_PRIVACY, esci, gestore, redirectTo, useCloud } from "../store/cloud";
import { useS } from "../store/store";
import { Button } from "../ui/Button";
import { Foglio } from "../ui/Foglio";

const campo = "h-11 w-full min-w-0 rounded-tasto border border-riga bg-foglio px-3 text-[15px] text-ink";
const REPO = "https://github.com/lorenzo-alessandri/Palestra-Rui";

function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export function Account({ go }: { go: (t: Tab) => void }) {
  const C = useCloud();
  const S = useS();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [confermaElimina, setConfermaElimina] = useState(false);
  const [msg, setMsg] = useState("");
  const [admin, setAdmin] = useState(false);
  const uid = C.user?.id;
  useEffect(() => {
    let vivo = true;
    if (uid) void gestore.isAdmin().then((a) => vivo && setAdmin(a));
    else setAdmin(false);
    return () => {
      vivo = false;
    };
  }, [uid]);

  if (!C.enabled)
    return (
      <div className="flex flex-col gap-5">
        <h1 className="m-0 text-[28px] font-semibold leading-tight tracking-[-0.01em]">Account</h1>
        <Foglio>
          <p className="m-0 text-mut">L'accesso con account non è attivo su questa versione. I progressi restano salvati in questo browser.</p>
          <Button className="mt-4" onClick={() => go("oggi")}>
            Torna a Oggi
          </Button>
        </Foglio>
      </div>
    );

  const invia = async (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErr("Scrivi un indirizzo email valido.");
    setBusy(true);
    await cloud.sendLink(email, redirectTo());
    setBusy(false);
  };
  const verifica = async (e: FormEvent) => {
    e.preventDefault();
    setErr("");
    if (!/^\d{6}$/.test(code.replace(/\s/g, ""))) return setErr("Il codice ha 6 cifre.");
    setBusy(true);
    await cloud.verifyCode(C.linkSentTo!, code);
    setBusy(false);
  };

  return (
    <div className="flex flex-col gap-5">
      <header>
        <h1 className="m-0 text-[28px] font-semibold leading-tight tracking-[-0.01em]">Account</h1>
        <p className="m-0 mt-1 max-w-[68ch] text-mut">
          Facoltativo. Con un account ritrovi i progressi su ogni dispositivo; senza, la palestra funziona lo stesso e salva tutto in questo browser.
        </p>
      </header>

      {C.user ? (
        <Foglio title="Il tuo account">
          <p className="m-0 text-[17px] font-semibold">{C.user.name || C.user.email}</p>
          {C.user.name && C.user.email && <p className="m-0 text-mut">{C.user.email}</p>}
          <p className="m-0 mt-1 text-[13px] text-mut">Accesso con {C.user.provider === "google" ? "Google" : "link via email"}</p>
          <p
            role="status"
            className={`mb-0 mt-4 rounded-tasto px-4 py-3 text-[15px] ${C.status === "errore" ? "bg-ko-soft text-ko" : C.status === "salvato" ? "bg-ok-soft text-ok" : "bg-blu-soft text-blu"}`}
          >
            {C.status === "errore"
              ? C.error
              : C.status === "sincronizzo"
                ? "Salvataggio in corso…"
                : `Progressi salvati nel tuo account: ${num(seenCount(S))} domande viste, ${S.sims.length} simulazioni.`}
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <Button onClick={() => void cloud.syncNow()}>Sincronizza ora</Button>
            {admin && (
              <Button variant="primary" onClick={() => go("statistiche")}>
                Statistiche del sito
              </Button>
            )}
            <Button
              variant="ghost"
              onClick={async () => {
                await esci();
                setMsg("Sei uscito. I tuoi progressi sono nel tuo account e li ritrovi al prossimo accesso.");
              }}
            >
              Esci
            </Button>
          </div>
          <p className="mb-0 mt-3 max-w-[68ch] text-[13px] text-mut">
            Uscendo i progressi vengono tolti da questo dispositivo, così chi lo usa dopo di te non li vede. Restano nel tuo account.
          </p>

          <div className="mt-5 border-t border-riga pt-4">
            {confermaElimina ? (
              <div role="alertdialog" aria-label="Conferma eliminazione account" className="flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-tasto bg-amb-soft px-4 py-3 text-amb">
                <span className="font-semibold">Elimini account e progressi salvati online. Non si torna indietro.</span>
                <span className="flex gap-2">
                  <Button
                    variant="danger"
                    small
                    onClick={async () => {
                      if (await cloud.deleteAccount()) {
                        setConfermaElimina(false);
                        setMsg("Account eliminato. Una copia dei progressi resta in questo browser: puoi cancellarla da Metodo, Azzera tutti i progressi.");
                      }
                    }}
                  >
                    Sì, elimina
                  </Button>
                  <Button small onClick={() => setConfermaElimina(false)}>
                    Annulla
                  </Button>
                </span>
              </div>
            ) : (
              <Button variant="danger" onClick={() => setConfermaElimina(true)}>
                Elimina account e dati
              </Button>
            )}
          </div>
        </Foglio>
      ) : (
        <Foglio title="Accedi o registrati">
          {msg && (
            <p role="status" className="mb-4 mt-0 rounded-tasto bg-ok-soft px-4 py-3 text-ok">
              {msg}
            </p>
          )}
          <Button className="w-full sm:w-auto" onClick={() => void cloud.google(redirectTo())} disabled={busy}>
            <GoogleG /> Continua con Google
          </Button>

          <div className="my-5 flex items-center gap-3 text-[13px] text-mut">
            <span className="h-px flex-1 bg-riga" />
            oppure con un link via email
            <span className="h-px flex-1 bg-riga" />
          </div>

          {!C.linkSentTo ? (
            <form onSubmit={invia} className="flex max-w-[560px] flex-col gap-2.5 sm:flex-row sm:items-end">
              <label className="flex min-w-0 flex-1 flex-col gap-1 text-[13px] text-mut">
                Email
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setErr("");
                    cloud.clearError();
                  }}
                  placeholder="nome@esempio.it"
                  className={campo}
                />
              </label>
              <Button variant="primary" type="submit" disabled={busy}>
                {busy ? "Invio…" : "Mandami il link"}
              </Button>
            </form>
          ) : (
            <div>
              <p className="m-0 max-w-[68ch]">
                Ti abbiamo mandato un'email a <strong className="font-semibold">{C.linkSentTo}</strong>. Apri il link da questo dispositivo e browser, oppure
                scrivi qui il codice di 6 cifre che trovi nella stessa email.
              </p>
              <form onSubmit={verifica} className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:items-end">
                <label className="flex flex-col gap-1 text-[13px] text-mut">
                  Codice
                  <input
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={code}
                    onChange={(e) => {
                      setCode(e.target.value);
                      setErr("");
                      cloud.clearError();
                    }}
                    placeholder="123456"
                    maxLength={7}
                    className={campo + " tnum w-40 tracking-[0.2em]"}
                  />
                </label>
                <Button variant="primary" type="submit" disabled={busy}>
                  Entra
                </Button>
                <Button variant="ghost" type="button" onClick={() => cloud.resetLink()}>
                  Cambia email
                </Button>
              </form>
              <p className="mb-0 mt-2 text-[13px] text-mut">Non la trovi? Controlla lo spam; il link vale un'ora.</p>
            </div>
          )}
          {(err || C.error) && (
            <p role="alert" className="mb-0 mt-3 text-[13px] text-ko">
              {err || C.error}
            </p>
          )}
          <p className="mb-0 mt-5 max-w-[68ch] text-[13px] text-mut">
            Al primo accesso l'account viene creato da solo. I progressi già presenti in questo browser vengono uniti a quelli dell'account. Accedendo accetti
            l'informativa qui sotto.
          </p>
        </Foglio>
      )}

      <Foglio title="Informativa privacy">
        <div className="flex max-w-[68ch] flex-col gap-3 text-[15px] [&_strong]:font-semibold">
          <p className="m-0">
            <strong>Chi tratta i dati.</strong> Il gestore di Palestra RUI, progetto gratuito e senza scopo di lucro.{" "}
            {CONTATTO_PRIVACY ? (
              <>Per qualsiasi richiesta: {CONTATTO_PRIVACY}.</>
            ) : (
              <>
                Per qualsiasi richiesta apri una segnalazione sul{" "}
                <a href={REPO} className="text-blu underline-offset-4 hover:underline">
                  repository del progetto
                </a>
                .
              </>
            )}
          </p>
          <p className="m-0">
            <strong>Quali dati.</strong> Solo se crei un account: il tuo indirizzo email (e, con Google, nome e immagine del profilo che Google comunica) e i tuoi
            progressi di studio: livello e risposte per ogni domanda, simulazioni, data d'esame se la imposti.
          </p>
          <p className="m-0">
            <strong>Perché.</strong> Per salvare i progressi e ritrovarli su altri dispositivi. Il gestore può analizzarli in forma aggregata, per esempio per
            capire quali domande sono le più difficili e migliorare la palestra. Non vengono venduti, ceduti o usati per pubblicità.
          </p>
          <p className="m-0">
            <strong>Dove.</strong> In un database Supabase con server nell'Unione europea; per l'accesso con Google interviene anche Google. Il sito non usa
            cookie di profilazione né statistiche di terze parti: nel browser restano solo i dati tecnici necessari al funzionamento.
          </p>
          <p className="m-0">
            <strong>Per quanto.</strong> Finché tieni l'account. Puoi eliminarlo in ogni momento con «Elimina account e dati»: i dati online vengono cancellati.
          </p>
          <p className="m-0">
            <strong>I tuoi diritti.</strong> Accesso, rettifica, cancellazione, portabilità (anche con «Esporta progressi» nel Metodo) e opposizione; puoi
            sempre presentare reclamo al Garante per la protezione dei dati personali.
          </p>
        </div>
      </Foglio>
    </div>
  );
}
