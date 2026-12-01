/* Collegamento a Supabase: login con link via email (o codice) e con Google, una riga di progressi per utente. */
import { createClient, type User } from "@supabase/supabase-js";
import type { Backend, CloudUser } from "../core/cloudSync";
import type { State } from "../core/leitner";

const TABELLA = "progressi";

const toUser = (u: User | null | undefined): CloudUser | null =>
  u
    ? {
        id: u.id,
        email: u.email ?? null,
        name: (u.user_metadata?.full_name as string) || (u.user_metadata?.name as string) || null,
        provider: (u.app_metadata?.provider as string) || null,
      }
    : null;

export function supabaseBackend(url: string, key: string): Backend {
  const sb = createClient(url, key, {
    auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "palestra-rui-auth" },
  });
  const ok = (r: { error: unknown }) => {
    if (r.error) throw r.error;
  };
  return {
    async currentUser() {
      const { data } = await sb.auth.getSession();
      return toUser(data.session?.user);
    },
    onAuthChange(cb) {
      sb.auth.onAuthStateChange((_e, session) => cb(toUser(session?.user)));
    },
    async sendLink(email, redirectTo) {
      ok(await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo, shouldCreateUser: true } }));
    },
    async verifyCode(email, code) {
      ok(await sb.auth.verifyOtp({ email, token: code, type: "email" }));
    },
    async signInWithGoogle(redirectTo) {
      ok(await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo } }));
    },
    async signOut() {
      ok(await sb.auth.signOut({ scope: "local" }));
    },
    async load(userId) {
      const r = await sb.from(TABELLA).select("stato").eq("user_id", userId).maybeSingle();
      ok(r);
      return (r.data as { stato: unknown } | null)?.stato ?? null;
    },
    async save(userId, stato: State) {
      ok(await sb.from(TABELLA).upsert({ user_id: userId, stato, aggiornato: new Date().toISOString() }));
    },
    async deleteAccount() {
      ok(await sb.rpc("elimina_account"));
    },
    async isAdmin() {
      const r = await sb.rpc("sono_gestore");
      return !r.error && r.data === true;
    },
    async stats() {
      const r = await sb.rpc("statistiche_gestore");
      ok(r);
      return r.data;
    },
  };
}
