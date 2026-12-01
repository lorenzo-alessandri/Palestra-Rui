/* Sincronizzazione dei progressi con un account online (facoltativo).
   La logica non dipende da Supabase: riceve un «backend» con poche funzioni, così si prova con un backend finto.
   Regole:
   - i dati locali restano la fonte di lavoro: l'app funziona anche offline e senza account;
   - all'accesso, progressi locali e online vengono uniti con la stessa regola dell'importazione (mergeInto);
   - ogni modifica viene salvata online dopo una breve pausa;
   - tornando sulla pagina si riprendono le novità degli altri dispositivi. */
import { mergeInto, type State } from "./leitner";

export interface CloudUser {
  id: string;
  email: string | null;
  name: string | null;
  provider: string | null;
}

export interface Backend {
  currentUser(): Promise<CloudUser | null>;
  onAuthChange(cb: (u: CloudUser | null) => void): void;
  sendLink(email: string, redirectTo: string): Promise<void>;
  verifyCode(email: string, code: string): Promise<void>;
  signInWithGoogle(redirectTo: string): Promise<void>;
  signOut(): Promise<void>;
  load(userId: string): Promise<unknown | null>;
  save(userId: string, stato: State): Promise<void>;
  deleteAccount(): Promise<void>;
  /* solo per il gestore del sito (facoltativi nel backend finto dei test) */
  isAdmin?(): Promise<boolean>;
  stats?(): Promise<unknown>;
}

export interface StoreLike {
  get(): State;
  update(fn: (s: State) => void): void;
  replace(s: State): void;
  subscribe(f: () => void): () => void;
}

export type CloudStatus = "off" | "anonimo" | "sincronizzo" | "salvato" | "errore";
export interface CloudState {
  enabled: boolean;
  user: CloudUser | null;
  status: CloudStatus;
  error: string | null;
  lastSync: number | null;
  /* email a cui è stato appena mandato il link */
  linkSentTo: string | null;
}

/* Lo stato salvato online è accettato solo se ha la forma dei progressi di Palestra RUI */
export function validRemote(x: unknown): Partial<State> | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Partial<State>;
  if (!o.p || typeof o.p !== "object" || Array.isArray(o.p)) return null;
  return o;
}

/* Messaggi d'errore comprensibili */
export function erroreItaliano(e: unknown): string {
  const m = String((e as { message?: string })?.message ?? e ?? "").toLowerCase();
  if (m.includes("not authorized")) return "L'invio delle email non è ancora configurato su questo sito. Usa l'accesso con Google oppure riprova più tardi.";
  /* il servizio di invio (SMTP) ha rifiutato l'email: limite giornaliero raggiunto o servizio non disponibile */
  if (m.includes("error sending") || m.includes("smtp"))
    return "L'email non è partita: il servizio di invio ha raggiunto il limite di oggi o non risponde. Accedi con Google, oppure riprova più tardi. I progressi restano su questo dispositivo.";
  if (m.includes("rate limit") || m.includes("too many") || m.includes("security purposes"))
    return "Troppe richieste in poco tempo. Aspetta un minuto e riprova.";
  if (m.includes("invalid") && m.includes("email")) return "Questo indirizzo email non sembra valido.";
  if (m.includes("expired") || m.includes("otp") || m.includes("token")) return "Il codice non è valido o è scaduto. Chiedi un nuovo link.";
  if (m.includes("failed to fetch") || m.includes("network")) return "Connessione assente: i progressi restano su questo dispositivo e verranno salvati appena torni online.";
  return "Qualcosa non ha funzionato con l'account. Riprova tra poco: i progressi restano su questo dispositivo.";
}

export function createCloud(backend: Backend | null, store: StoreLike, opt: { delayMs?: number; now?: () => number } = {}) {
  const delay = opt.delayMs ?? 1500;
  const now = opt.now ?? Date.now;
  let st: CloudState = { enabled: !!backend, user: null, status: backend ? "anonimo" : "off", error: null, lastSync: null, linkSentTo: null };
  const subs = new Set<() => void>();
  const set = (p: Partial<CloudState>) => {
    st = { ...st, ...p };
    subs.forEach((f) => f());
  };
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pulling = false;
  let lastSaved = -1;

  async function push(): Promise<void> {
    if (!backend || !st.user) return;
    timer = null;
    const s = store.get();
    if (s.t === lastSaved) return;
    set({ status: "sincronizzo" });
    try {
      await backend.save(st.user.id, s);
      lastSaved = s.t;
      set({ status: "salvato", error: null, lastSync: now() });
    } catch (e) {
      set({ status: "errore", error: erroreItaliano(e) });
    }
  }

  /* Riprende lo stato online e lo unisce a quello locale; poi salva l'unione */
  async function pull(): Promise<void> {
    if (!backend || !st.user || pulling) return;
    pulling = true;
    set({ status: "sincronizzo" });
    try {
      const remote = validRemote(await backend.load(st.user.id));
      let cambiato = false;
      if (remote) store.update((s) => (cambiato = mergeInto(s, remote)));
      pulling = false;
      /* salva sempre dopo l'unione, così l'account contiene anche i progressi locali */
      lastSaved = -1;
      if (timer) clearTimeout(timer);
      await push();
      void cambiato;
    } catch (e) {
      pulling = false;
      set({ status: "errore", error: erroreItaliano(e) });
    }
  }

  async function onUser(u: CloudUser | null) {
    const prima = st.user?.id;
    set({ user: u, status: u ? "sincronizzo" : backend ? "anonimo" : "off", error: null, linkSentTo: u ? null : st.linkSentTo });
    if (u && u.id !== prima) await pull();
  }

  if (backend) {
    store.subscribe(() => {
      if (!st.user || pulling) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void push(), delay);
    });
    backend.onAuthChange((u) => void onUser(u));
  }

  return {
    get: () => st,
    subscribe(f: () => void) {
      subs.add(f);
      return () => subs.delete(f);
    },
    async init() {
      if (!backend) return;
      try {
        await onUser(await backend.currentUser());
      } catch (e) {
        set({ status: "errore", error: erroreItaliano(e) });
      }
    },
    async sendLink(email: string, redirectTo: string): Promise<boolean> {
      if (!backend) return false;
      try {
        await backend.sendLink(email.trim(), redirectTo);
        set({ linkSentTo: email.trim(), error: null });
        return true;
      } catch (e) {
        set({ error: erroreItaliano(e) });
        return false;
      }
    },
    async verifyCode(email: string, code: string): Promise<boolean> {
      if (!backend) return false;
      try {
        await backend.verifyCode(email.trim(), code.replace(/\s/g, ""));
        return true;
      } catch (e) {
        set({ error: erroreItaliano(e) });
        return false;
      }
    },
    async google(redirectTo: string) {
      if (!backend) return;
      try {
        await backend.signInWithGoogle(redirectTo);
      } catch (e) {
        set({ error: erroreItaliano(e) });
      }
    },
    syncNow: () => pull(),
    /* Uscendo si salva l'ultima versione e si tolgono i progressi da questo dispositivo (restano nell'account) */
    async signOut(blank: () => State) {
      if (!backend) return;
      if (timer) {
        clearTimeout(timer);
        await push();
      }
      try {
        await backend.signOut();
      } catch {}
      set({ user: null, status: "anonimo", lastSync: null, linkSentTo: null });
      lastSaved = -1;
      store.replace(blank());
    },
    /* Elimina account e dati online; la copia su questo dispositivo resta */
    async deleteAccount(): Promise<boolean> {
      if (!backend || !st.user) return false;
      if (timer) clearTimeout(timer);
      try {
        await backend.deleteAccount();
        try {
          await backend.signOut();
        } catch {}
        set({ user: null, status: "anonimo", lastSync: null, error: null });
        lastSaved = -1;
        return true;
      } catch (e) {
        set({ error: erroreItaliano(e) });
        return false;
      }
    },
    clearError: () => set({ error: null }),
    resetLink: () => set({ linkSentTo: null, error: null }),
  };
}
export type Cloud = ReturnType<typeof createCloud>;
