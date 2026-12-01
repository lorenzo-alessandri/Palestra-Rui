import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCloud, erroreItaliano, validRemote, type Backend, type CloudUser, type StoreLike } from "./cloudSync";
import { blank, type State } from "./leitner";
import { CURR } from "./data";

/* Un «server» in memoria condiviso da più dispositivi, e un archivio locale per dispositivo */
function server() {
  const rows = new Map<string, State>();
  let logged: CloudUser | null = null;
  const listeners: ((u: CloudUser | null) => void)[] = [];
  const io = { saves: 0, fail: false };
  const backend = (): Backend => ({
    currentUser: async () => logged,
    onAuthChange: (cb) => void listeners.push(cb),
    sendLink: async (email) => {
      if (!email.includes("@")) throw new Error("Invalid email");
    },
    verifyCode: async (email, code) => {
      if (code !== "123456") throw new Error("Token has expired or is invalid");
      logged = { id: "u1", email, name: null, provider: "email" };
      listeners.forEach((f) => f(logged));
    },
    signInWithGoogle: async () => {},
    signOut: async () => {
      logged = null;
    },
    load: async (id) => {
      if (io.fail) throw new Error("Failed to fetch");
      return rows.get(id) ? structuredClone(rows.get(id)) : null;
    },
    save: async (id, s) => {
      if (io.fail) throw new Error("Failed to fetch");
      io.saves++;
      rows.set(id, structuredClone(s));
    },
    deleteAccount: async () => {
      if (logged) rows.delete(logged.id);
      logged = null;
    },
  });
  const login = (u: CloudUser) => {
    logged = u;
    listeners.forEach((f) => f(u));
  };
  return { rows, backend, login, io };
}

function device(init?: State): StoreLike & { s: State } {
  const subs = new Set<() => void>();
  const d = {
    s: init ?? blank(),
    get: () => d.s,
    update(fn: (s: State) => void) {
      fn(d.s);
      d.s = { ...d.s, t: d.s.t + 1 };
      subs.forEach((f) => f());
    },
    replace(s: State) {
      d.s = s;
      subs.forEach((f) => f());
    },
    subscribe(f: () => void) {
      subs.add(f);
      return () => subs.delete(f);
    },
  };
  return d;
}
const flush = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
  await vi.advanceTimersByTimeAsync(2000);
};
const U: CloudUser = { id: "u1", email: "a@b.it", name: "Ada", provider: "google" };

describe("account facoltativo", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("senza chiavi l'account è spento e nulla cambia", async () => {
    const d = device();
    const c = createCloud(null, d);
    await c.init();
    expect(c.get()).toMatchObject({ enabled: false, status: "off", user: null });
    d.update((s) => (s.p[CURR[0]] = [2, 1, 1, 0]));
    expect(await c.sendLink("a@b.it", "/")).toBe(false);
  });

  it("all'accesso unisce i progressi locali a quelli dell'account e salva l'unione", async () => {
    const srv = server();
    const remoto = blank();
    remoto.p[CURR[0]] = [4, 100, 3, 0];
    srv.rows.set("u1", remoto);
    const d = device();
    d.update((s) => (s.p[CURR[1]] = [1, 50, 0, 1]));
    const c = createCloud(srv.backend(), d, { delayMs: 1000 });
    await c.init();
    srv.login(U);
    await flush();
    expect(Object.keys(d.s.p).length).toBe(2);
    expect(Object.keys(srv.rows.get("u1")!.p).length).toBe(2);
    expect(c.get()).toMatchObject({ status: "salvato", user: { email: "a@b.it" } });
  });

  it("ogni risposta viene salvata online dopo una breve pausa, una volta sola", async () => {
    const srv = server();
    const d = device();
    const c = createCloud(srv.backend(), d, { delayMs: 1000 });
    srv.login(U);
    await flush();
    const prima = srv.io.saves;
    for (let i = 0; i < 5; i++) d.update((s) => (s.p[CURR[i]] = [2, 9, 1, 0]));
    await vi.advanceTimersByTimeAsync(500);
    expect(srv.io.saves).toBe(prima);
    await vi.advanceTimersByTimeAsync(1000);
    expect(srv.io.saves).toBe(prima + 1);
    expect(Object.keys(srv.rows.get("u1")!.p).length).toBe(5);
    void c;
  });

  it("due dispositivi con lo stesso account si allineano", async () => {
    const srv = server();
    const pc = device();
    const tel = device();
    const cpc = createCloud(srv.backend(), pc, { delayMs: 100 });
    const ctel = createCloud(srv.backend(), tel, { delayMs: 100 });
    srv.login(U);
    await flush();
    pc.update((s) => (s.p[CURR[0]] = [3, 9, 2, 0]));
    await flush();
    tel.update((s) => (s.p[CURR[1]] = [1, 9, 0, 2]));
    await flush();
    await cpc.syncNow();
    expect(Object.keys(pc.s.p).sort()).toEqual(Object.keys(srv.rows.get("u1")!.p).sort());
    expect(Object.keys(pc.s.p).length).toBe(2);
    void ctel;
  });

  it("senza connessione i progressi restano locali e l'errore è spiegato", async () => {
    const srv = server();
    const d = device();
    const c = createCloud(srv.backend(), d, { delayMs: 100 });
    srv.login(U);
    await flush();
    srv.io.fail = true;
    d.update((s) => (s.p[CURR[0]] = [2, 9, 1, 0]));
    await flush();
    expect(c.get().status).toBe("errore");
    expect(c.get().error).toContain("Connessione assente");
    expect(d.s.p[CURR[0]]).toBeTruthy();
    srv.io.fail = false;
    d.update((s) => (s.p[CURR[1]] = [2, 9, 1, 0]));
    await flush();
    expect(c.get().status).toBe("salvato");
    expect(Object.keys(srv.rows.get("u1")!.p).length).toBe(2);
  });

  it("accesso con codice: codice sbagliato spiegato, codice giusto entra", async () => {
    const srv = server();
    const c = createCloud(srv.backend(), device(), { delayMs: 100 });
    expect(await c.sendLink("non-valida", "/")).toBe(false);
    expect(c.get().error).toContain("non sembra valido");
    expect(await c.sendLink("a@b.it", "/")).toBe(true);
    expect(c.get().linkSentTo).toBe("a@b.it");
    expect(await c.verifyCode("a@b.it", "000000")).toBe(false);
    expect(c.get().error).toContain("scaduto");
    expect(await c.verifyCode("a@b.it", "123 456")).toBe(true);
    await flush();
    expect(c.get().user?.email).toBe("a@b.it");
  });

  it("uscendo salva l'ultima modifica e toglie i progressi da questo dispositivo", async () => {
    const srv = server();
    const d = device();
    const c = createCloud(srv.backend(), d, { delayMs: 5000 });
    srv.login(U);
    await flush();
    d.update((s) => (s.p[CURR[0]] = [2, 9, 1, 0]));
    await c.signOut(blank);
    expect(srv.rows.get("u1")!.p[CURR[0]]).toBeTruthy();
    expect(Object.keys(d.s.p).length).toBe(0);
    expect(c.get()).toMatchObject({ user: null, status: "anonimo" });
  });

  it("eliminare l'account cancella i dati online e lascia la copia locale", async () => {
    const srv = server();
    const d = device();
    const c = createCloud(srv.backend(), d, { delayMs: 100 });
    srv.login(U);
    d.update((s) => (s.p[CURR[0]] = [2, 9, 1, 0]));
    await flush();
    expect(srv.rows.has("u1")).toBe(true);
    expect(await c.deleteAccount()).toBe(true);
    expect(srv.rows.has("u1")).toBe(false);
    expect(d.s.p[CURR[0]]).toBeTruthy();
    expect(c.get().user).toBeNull();
  });
});

describe("dati online e messaggi", () => {
  it("rifiuta stati online con forma sbagliata", () => {
    expect(validRemote(null)).toBeNull();
    expect(validRemote({ x: 1 })).toBeNull();
    expect(validRemote({ p: [] })).toBeNull();
    expect(validRemote({ p: {} })).toEqual({ p: {} });
  });
  it("traduce gli errori più comuni", () => {
    expect(erroreItaliano(new Error("Email address not authorized"))).toContain("non è ancora configurato");
    expect(erroreItaliano(new Error("email rate limit exceeded"))).toContain("Troppe richieste");
    expect(erroreItaliano(new Error("Error sending magic link email"))).toContain("Accedi con Google");
    expect(erroreItaliano("boh")).toContain("Riprova");
  });
});
