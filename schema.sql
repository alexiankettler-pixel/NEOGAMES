-- =====================================================================
-- NeoArcade : schéma Supabase
-- À coller dans Supabase > SQL Editor > New query > Run
-- =====================================================================

-- ---------- Tables ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text unique not null,
  xp int not null default 0,
  coins int not null default 0,
  premium boolean not null default false,
  last_daily timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.game_progress (
  user_id uuid not null references auth.users on delete cascade,
  game text not null,
  data jsonb not null default '{}'::jsonb,
  best_score int not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, game)
);

-- ---------- Sécurité (RLS) ----------
alter table public.profiles enable row level security;
alter table public.game_progress enable row level security;

-- Un joueur peut LIRE son profil, jamais l'écrire directement
-- (xp / pièces / premium ne passent que par les fonctions ci-dessous).
drop policy if exists "profil: lecture perso" on public.profiles;
create policy "profil: lecture perso" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "sauvegarde: lecture perso" on public.game_progress;
create policy "sauvegarde: lecture perso" on public.game_progress
  for select using (auth.uid() = user_id);

-- ---------- Création automatique du profil à l'inscription ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  base text;
  final_name text;
begin
  base := coalesce(nullif(trim(new.raw_user_meta_data->>'username'), ''), split_part(new.email, '@', 1));
  base := left(regexp_replace(base, '[^a-zA-Z0-9_\-]', '', 'g'), 20);
  if base = '' then base := 'joueur'; end if;
  final_name := base;
  while exists (select 1 from public.profiles where username = final_name) loop
    final_name := base || floor(random() * 9000 + 1000)::int;
  end loop;
  insert into public.profiles (id, username) values (new.id, final_name);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Gagner de l'XP / des pièces (plafonné par appel) ----------
-- Anti-triche : fenêtre d'une heure avec un plafond d'XP et de pièces gagnables en jeu
-- (à ajuster selon ton économie de jeu).
alter table public.profiles add column if not exists win_start timestamptz;
alter table public.profiles add column if not exists win_xp int not null default 0;
alter table public.profiles add column if not exists win_coins int not null default 0;

create or replace function public.award_progress(p_game text, p_xp int, p_coins int, p_score int)
returns public.profiles language plpgsql security definer set search_path = public as $$
declare
  result public.profiles;
  cur public.profiles;
  add_xp int := greatest(0, least(p_xp, 500));
  add_coins int := greatest(0, least(p_coins, 100));
  max_xp_h constant int := 3000;
  max_coins_h constant int := 250;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;

  select * into cur from public.profiles where id = auth.uid() for update;
  if cur.win_start is null or cur.win_start < now() - interval '1 hour' then
    cur.win_start := now(); cur.win_xp := 0; cur.win_coins := 0;
  end if;
  add_xp := greatest(0, least(add_xp, max_xp_h - cur.win_xp));
  add_coins := greatest(0, least(add_coins, max_coins_h - cur.win_coins));

  update public.profiles
     set xp = xp + add_xp,
         coins = coins + add_coins,
         win_start = cur.win_start,
         win_xp = cur.win_xp + add_xp,
         win_coins = cur.win_coins + add_coins
   where id = auth.uid()
   returning * into result;

  insert into public.game_progress (user_id, game, best_score)
  values (auth.uid(), p_game, greatest(0, p_score))
  on conflict (user_id, game)
  do update set best_score = greatest(public.game_progress.best_score, excluded.best_score),
                updated_at = now();
  return result;
end $$;

-- ---------- Dépenser des pièces ----------
create or replace function public.spend_coins(p_amount int)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  n int;
begin
  if auth.uid() is null or p_amount <= 0 then return false; end if;
  update public.profiles set coins = coins - p_amount
   where id = auth.uid() and coins >= p_amount;
  get diagnostics n = row_count;
  return n > 0;
end $$;

-- ---------- Sauvegarde de partie (ville, histoire, etc.) ----------
create or replace function public.save_game(p_game text, p_data jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if pg_column_size(p_data) > 200000 then raise exception 'save too large'; end if;
  insert into public.game_progress (user_id, game, data)
  values (auth.uid(), p_game, p_data)
  on conflict (user_id, game)
  do update set data = excluded.data, updated_at = now();
end $$;

-- ---------- Bonus quotidien (1 fois / 20 h) ----------
create or replace function public.claim_daily()
returns int language plpgsql security definer set search_path = public as $$
declare
  reward int := 20;
  claimed int;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  update public.profiles
     set coins = coins + reward, last_daily = now()
   where id = auth.uid()
     and (last_daily is null or last_daily < now() - interval '20 hours');
  get diagnostics claimed = row_count;
  if claimed = 0 then return 0; end if;
  return reward;
end $$;

-- ---------- Classement ----------
create or replace function public.leaderboard(p_game text)
returns table (username text, best_score int)
language sql security definer set search_path = public as $$
  select p.username, g.best_score
    from public.game_progress g
    join public.profiles p on p.id = g.user_id
   where g.game = p_game and g.best_score > 0
   order by g.best_score desc
   limit 10;
$$;

grant execute on function public.award_progress(text, int, int, int) to authenticated;
grant execute on function public.spend_coins(int) to authenticated;
grant execute on function public.save_game(text, jsonb) to authenticated;
grant execute on function public.claim_daily() to authenticated;
grant execute on function public.leaderboard(text) to anon, authenticated;
