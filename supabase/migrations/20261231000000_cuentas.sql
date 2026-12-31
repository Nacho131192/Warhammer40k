-- Bajamar: perfiles, partidas y listas en la nube.
-- Pégalo en el editor SQL de Supabase o aplícalo con `supabase db push`.
-- Cada persona solo puede leer y escribir lo suyo. No hay datos públicos.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null default 'Marea' check (char_length(btrim(username)) between 3 and 24),
  avatar text not null default 'rosa-laton' check (avatar ~ '^[a-z]+-[a-z]+$' and char_length(avatar) <= 40),
  favorite_faction text check (char_length(favorite_faction) <= 60),
  settings jsonb not null default '{}' check (jsonb_typeof(settings) = 'object' and pg_column_size(settings) <= 8192),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default 'epoch'
);

create table public.matches (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id uuid not null,
  played_at timestamptz not null,
  result text not null check (result in ('victoria', 'derrota', 'empate', 'local')),
  vp smallint not null check (vp between 0 and 999),
  rival_vp smallint not null check (rival_vp between 0 and 999),
  faction text not null check (char_length(faction) <= 60),
  army text not null default '' check (char_length(army) <= 80),
  details jsonb not null default '{}' check (jsonb_typeof(details) = 'object' and pg_column_size(details) <= 4096),
  primary key (user_id, id)
);
create index matches_user_played on public.matches (user_id, played_at desc);

create table public.armies (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 60),
  data jsonb check (pg_column_size(data) <= 16384),
  -- Una lista borrada conserva su fila con deleted = true para que el borrado llegue a los demás dispositivos.
  deleted boolean not null default false,
  updated_at timestamptz not null,
  primary key (user_id, id),
  check (deleted or data is not null)
);

alter table public.profiles enable row level security;
alter table public.matches enable row level security;
alter table public.armies enable row level security;

-- Los permisos son una capa aparte de RLS: se retira todo y se concede lo justo.
revoke all on public.profiles, public.matches, public.armies from anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert on public.matches to authenticated;
grant select, insert, update, delete on public.armies to authenticated;

create policy "perfil: leer el propio" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "perfil: crear el propio" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "perfil: cambiar el propio" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Las partidas no se editan: solo se añaden.
create policy "partidas: leer las propias" on public.matches for select to authenticated using ((select auth.uid()) = user_id);
create policy "partidas: añadir propias" on public.matches for insert to authenticated with check ((select auth.uid()) = user_id);

create policy "listas: leer las propias" on public.armies for select to authenticated using ((select auth.uid()) = user_id);
create policy "listas: crear propias" on public.armies for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "listas: cambiar propias" on public.armies for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "listas: borrar propias" on public.armies for delete to authenticated using ((select auth.uid()) = user_id);

-- Tope por cuenta, para que nadie llene la base con la clave pública.
create function public.limit_rows() returns trigger language plpgsql security invoker set search_path = '' as $$
declare n bigint;
begin
  execute format('select count(*) from public.%I where user_id = $1', tg_table_name) into n using new.user_id;
  if n >= tg_argv[0]::bigint then raise exception 'Límite de % filas alcanzado', tg_argv[0] using errcode = 'check_violation'; end if;
  return new;
end $$;
create trigger matches_limit before insert on public.matches for each row execute function public.limit_rows('5000');
create trigger armies_limit before insert on public.armies for each row execute function public.limit_rows('300');

-- Perfil automático al registrarse.
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
declare wanted text := btrim(coalesce(new.raw_user_meta_data ->> 'username', ''));
begin
  insert into public.profiles (id, username) values (new.id, case when char_length(wanted) between 3 and 24 then wanted else 'Marea' end) on conflict (id) do nothing;
  return new;
end $$;
revoke all on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- Estadísticas. security_invoker hace que la vista respete las políticas de quien consulta.
create view public.player_stats with (security_invoker = true) as
select user_id,
  count(*) filter (where result <> 'local') as played,
  count(*) filter (where result = 'victoria') as wins,
  count(*) filter (where result = 'derrota') as losses,
  count(*) filter (where result = 'empate') as draws,
  coalesce(sum(vp) filter (where result <> 'local'), 0) as total_vp,
  mode() within group (order by faction) as top_faction
from public.matches group by user_id;
revoke all on public.player_stats from anon, authenticated;
grant select on public.player_stats to authenticated;

-- Borrar la cuenta propia y, en cascada, todos sus datos.
create function public.delete_my_account() returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Hay que iniciar sesión'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
