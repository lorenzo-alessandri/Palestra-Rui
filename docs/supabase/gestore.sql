-- Palestra RUI: statistiche per il gestore e «sveglia» del database.
-- Da incollare una volta in Supabase: SQL Editor → New query → Run. Si può rieseguire senza danni.

-- 1. Chi vede le statistiche: solo gli indirizzi in questa tabella.
--    Nessuno può leggerla o modificarla dall'app; la si cambia solo dal SQL Editor.
create table if not exists public.gestori (email text primary key);
alter table public.gestori enable row level security;
revoke all on public.gestori from anon, authenticated;

-- Per aggiungere un gestore:
-- insert into public.gestori (email) values ('nome@esempio.it') on conflict do nothing;

-- 2. «Sei un gestore?» (serve all'app per mostrare il collegamento alle statistiche)
create or replace function public.sono_gestore()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.gestori g where lower(g.email) = lower(auth.jwt() ->> 'email'));
$$;
revoke all on function public.sono_gestore() from public, anon;
grant execute on function public.sono_gestore() to authenticated;

-- 3. Statistiche aggregate: numeri, nessun indirizzo email e nessun dato del singolo utente.
--    Ogni domanda è salvata come [livello, scadenza, giuste, sbagliate]; il registro giornaliero come
--    giorno → [risposte, giuste]; i giorni sono contati dal 1/1/1970.
create or replace function public.statistiche_gestore()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  oggi int := (current_date - date '1970-01-01');
  r jsonb;
begin
  if not public.sono_gestore() then
    raise exception 'non autorizzato';
  end if;

  select jsonb_build_object(
    'generato', now(),

    'iscritti', (select count(*) from auth.users),
    'iscritti_7', (select count(*) from auth.users where created_at > now() - interval '7 days'),
    'iscritti_30', (select count(*) from auth.users where created_at > now() - interval '30 days'),
    'accesso', coalesce((
      select jsonb_object_agg(k, n) from (
        select coalesce(raw_app_meta_data ->> 'provider', 'email') as k, count(*) as n
        from auth.users group by 1) x), '{}'::jsonb),

    'con_progressi', (select count(*) from public.progressi),
    'attivi_7', (select count(*) from public.progressi where aggiornato > now() - interval '7 days'),
    'attivi_30', (select count(*) from public.progressi where aggiornato > now() - interval '30 days'),

    -- domande viste da ciascun utente (solo i numeri, ordinati)
    'viste', coalesce((
      select jsonb_agg(n order by n) from (
        select (select count(*) from jsonb_object_keys(coalesce(stato -> 'p', '{}'::jsonb))) as n
        from public.progressi) x), '[]'::jsonb),

    -- risposte date ogni giorno, ultimi 60 giorni: [giorno, risposte, giuste, utenti]
    'giorni', coalesce((
      select jsonb_agg(jsonb_build_array(g, ris, giu, ut) order by g) from (
        select l.key::int as g,
               sum((l.value ->> 0)::int) as ris,
               sum((l.value ->> 1)::int) as giu,
               count(*) as ut
        from public.progressi p, jsonb_each(coalesce(p.stato -> 'log', '{}'::jsonb)) l
        where l.key ~ '^\d+$' and l.key::int > oggi - 60
        group by 1) x), '[]'::jsonb),

    -- simulazioni: [giorno, punteggio, giuste, sbagliate, omesse]
    'simulazioni', coalesce((
      select jsonb_agg(jsonb_build_array((s ->> 'd')::int, (s ->> 'sc')::numeric, (s ->> 'c')::int, (s ->> 'w')::int, (s ->> 'o')::int)
                       order by (s ->> 'd')::int)
      from public.progressi p, jsonb_array_elements(coalesce(p.stato -> 'sims', '[]'::jsonb)) s), '[]'::jsonb),
    'utenti_con_simulazioni', (select count(*) from public.progressi where jsonb_array_length(coalesce(stato -> 'sims', '[]'::jsonb)) > 0),

    -- ogni domanda: [quesito, giuste, sbagliate, utenti]
    'domande', coalesce((
      select jsonb_agg(jsonb_build_array(q, giu, sba, ut)) from (
        select d.key::int as q,
               sum((d.value ->> 2)::int) as giu,
               sum((d.value ->> 3)::int) as sba,
               count(*) as ut
        from public.progressi p, jsonb_each(coalesce(p.stato -> 'p', '{}'::jsonb)) d
        where d.key ~ '^\d+$' and jsonb_typeof(d.value) = 'array'
        group by 1) x), '[]'::jsonb)
  ) into r;
  return r;
end;
$$;
revoke all on function public.statistiche_gestore() from public, anon;
grant execute on function public.statistiche_gestore() to authenticated;

-- 4. Sveglia: sul piano gratuito Supabase mette in pausa i progetti senza attività per una settimana.
--    Un'azione di GitHub chiama questa funzione ogni tre giorni. Non legge né scrive dati.
create or replace function public.sveglia()
returns timestamptz
language sql
stable
set search_path = ''
as $$ select now(); $$;
revoke all on function public.sveglia() from public;
grant execute on function public.sveglia() to anon, authenticated;
