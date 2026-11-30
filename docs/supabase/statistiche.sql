-- Palestra RUI: interrogazioni per il gestore.
-- Si eseguono dal SQL Editor di Supabase, che vede tutte le righe (gli utenti dall'app vedono solo la propria).
-- Ogni blocco è indipendente: selezionalo ed esegui.

-- Iscritti, per metodo di accesso
select coalesce(raw_app_meta_data ->> 'provider', 'email') as accesso, count(*) as iscritti
from auth.users group by 1 order by 2 desc;

-- Utenti attivi negli ultimi 7 e 30 giorni
select
  count(*) filter (where aggiornato > now() - interval '7 days')  as attivi_7_giorni,
  count(*) filter (where aggiornato > now() - interval '30 days') as attivi_30_giorni,
  count(*) as con_progressi
from public.progressi;

-- Le 50 domande sbagliate più spesso da tutti gli utenti (numero del quesito IVASS)
-- Ogni domanda è salvata come [livello, scadenza, giuste, sbagliate].
select d.key::int as quesito,
       sum((d.value ->> 3)::int) as sbagliate,
       sum((d.value ->> 2)::int) as giuste,
       count(*) as utenti,
       round(100.0 * sum((d.value ->> 3)::int) / nullif(sum((d.value ->> 2)::int + (d.value ->> 3)::int), 0), 1) as perc_errore
from public.progressi p, jsonb_each(p.stato -> 'p') d
group by 1
having count(*) >= 3
order by perc_errore desc, sbagliate desc
limit 50;

-- Simulazioni: quante, punteggio medio, quota di idonei
select count(*) as simulazioni,
       round(avg((s ->> 'sc')::numeric), 1) as punteggio_medio,
       round(100.0 * avg(((s ->> 'sc')::numeric >= 60)::int), 1) as perc_idonei
from public.progressi p, jsonb_array_elements(p.stato -> 'sims') s;

-- Punteggio medio per settimana (data della simulazione = giorni dal 1/1/1970)
select date_trunc('week', date '1970-01-01' + (s ->> 'd')::int) as settimana,
       count(*) as simulazioni,
       round(avg((s ->> 'sc')::numeric), 1) as punteggio_medio
from public.progressi p, jsonb_array_elements(p.stato -> 'sims') s
group by 1 order by 1;

-- Domande viste per utente (senza email: solo numeri)
select count(*) as utenti,
       round(avg((select count(*) from jsonb_object_keys(stato -> 'p')))) as domande_viste_in_media
from public.progressi;
