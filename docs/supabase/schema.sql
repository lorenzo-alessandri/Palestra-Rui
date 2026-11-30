-- Palestra RUI: account facoltativo e progressi online.
-- Da incollare una volta in Supabase: SQL Editor → New query → Run.

-- Una riga per utente con lo stesso stato salvato nel browser (chiave palestra-rui-v1).
create table if not exists public.progressi (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  stato      jsonb not null,
  aggiornato timestamptz not null default now()
);

-- Ogni utente vede e modifica solo la propria riga.
alter table public.progressi enable row level security;

drop policy if exists "progressi: leggi i tuoi" on public.progressi;
drop policy if exists "progressi: crea i tuoi" on public.progressi;
drop policy if exists "progressi: aggiorna i tuoi" on public.progressi;
drop policy if exists "progressi: elimina i tuoi" on public.progressi;

create policy "progressi: leggi i tuoi" on public.progressi
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "progressi: crea i tuoi" on public.progressi
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "progressi: aggiorna i tuoi" on public.progressi
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "progressi: elimina i tuoi" on public.progressi
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.progressi from anon;
grant select, insert, update, delete on public.progressi to authenticated;

-- Limite di sicurezza: uno stato non supera 2 MB (uno reale pesa circa 50–150 KB).
alter table public.progressi drop constraint if exists progressi_dimensione;
alter table public.progressi add constraint progressi_dimensione check (pg_column_size(stato) < 2000000);

-- «Elimina account e dati»: l'utente cancella sé stesso; la riga dei progressi va via con on delete cascade.
create or replace function public.elimina_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'non autenticato';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.elimina_account() from public, anon;
grant execute on function public.elimina_account() to authenticated;
