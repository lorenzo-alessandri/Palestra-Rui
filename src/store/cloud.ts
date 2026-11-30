/* L'account online è attivo solo se il sito è stato costruito con le chiavi pubbliche di Supabase.
   Senza chiavi (o nell'anteprima) l'app resta com'era: progressi solo nel browser. */
import { useSyncExternalStore } from "react";
import { createCloud } from "../core/cloudSync";
import { blank } from "../core/leitner";
import { store } from "./store";
import { supabaseBackend } from "./supabaseBackend";

const URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const CONTATTO_PRIVACY = (import.meta.env.VITE_CONTATTO_PRIVACY as string | undefined) || null;

const attivo = !__ANTEPRIMA__ && !!URL && !!KEY;
export const cloud = createCloud(attivo ? supabaseBackend(URL!, KEY!) : null, store);

/* Indirizzo a cui tornare dopo il login: la pagina dell'app, senza la parte dopo # */
export const redirectTo = () => location.origin + location.pathname;

/* Dopo il ritorno dal login l'indirizzo contiene ?code=…: una volta usato, lo togliamo */
export function pulisciIndirizzo() {
  if (/[?&](code|error)=/.test(location.search)) history.replaceState(null, "", location.pathname + location.hash);
}

export const esci = () => cloud.signOut(blank);
export const useCloud = () => useSyncExternalStore(cloud.subscribe, cloud.get);

void cloud.init().then(pulisciIndirizzo);
addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && cloud.get().user) void cloud.syncNow();
});
