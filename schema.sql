-- PROJECT KSOCCER ONLINE
-- Execute este arquivo inteiro no SQL Editor do seu projeto Supabase.

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 3 and 28),
  short_name text not null check (char_length(btrim(short_name)) between 3 and 4),
  primary_color text not null default '#1649b8' check (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  secondary_color text not null default '#f5f5f5' check (secondary_color ~ '^#[0-9A-Fa-f]{6}$'),
  formation text not null default '4-3-3',
  created_at timestamptz not null default now()
);

create unique index if not exists teams_name_unique_idx
  on public.teams (lower(regexp_replace(btrim(name), '[[:space:]]+', ' ', 'g')));

create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 28),
  shirt_number integer not null check (shirt_number between 1 and 99),
  slot integer not null check (slot between 0 and 10),
  role text not null check (role in ('GK', 'DEF', 'MID', 'FWD')),
  position_code text not null,
  height_cm integer not null check (height_cm between 120 and 220),
  weight_kg numeric(5,1) not null check (weight_kg between 30 and 150),
  age integer not null check (age between 8 and 18),
  skin_color text not null default '#8a5230' check (skin_color ~ '^#[0-9A-Fa-f]{6}$'),
  hair_color text not null default '#141010' check (hair_color ~ '^#[0-9A-Fa-f]{6}$'),
  preferred_foot text not null default 'right' check (preferred_foot in ('right', 'left')),
  pace integer not null default 70 check (pace between 1 and 99),
  shoot integer not null default 70 check (shoot between 1 and 99),
  pass integer not null default 70 check (pass between 1 and 99),
  dribble integer not null default 70 check (dribble between 1 and 99),
  defend integer not null default 70 check (defend between 1 and 99),
  physical integer not null default 70 check (physical between 1 and 99),
  gk integer not null default 70 check (gk between 1 and 99),
  created_at timestamptz not null default now()
);

-- Nome de jogador é exclusivo em todo o jogo, mesmo entre times diferentes.
create unique index if not exists players_name_unique_idx
  on public.players (lower(regexp_replace(btrim(name), '[[:space:]]+', ' ', 'g')));
-- Número de camisa e vaga são exclusivos dentro de cada time.
create unique index if not exists players_team_number_unique_idx
  on public.players (team_id, shirt_number);
create unique index if not exists players_team_slot_unique_idx
  on public.players (team_id, slot);

alter table public.teams enable row level security;
alter table public.players enable row level security;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.teams to authenticated;
grant select, insert, update, delete on public.players to authenticated;

drop policy if exists "teams are visible to signed-in players" on public.teams;
create policy "teams are visible to signed-in players"
  on public.teams for select to authenticated using (true);

drop policy if exists "users create their own teams" on public.teams;
create policy "users create their own teams"
  on public.teams for insert to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists "owners update their teams" on public.teams;
create policy "owners update their teams"
  on public.teams for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "owners delete their teams" on public.teams;
create policy "owners delete their teams"
  on public.teams for delete to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists "players are visible to signed-in players" on public.players;
create policy "players are visible to signed-in players"
  on public.players for select to authenticated using (true);

drop policy if exists "owners add players to their teams" on public.players;
create policy "owners add players to their teams"
  on public.players for insert to authenticated
  with check (
    owner_id = (select auth.uid()) and
    exists (
      select 1 from public.teams t
      where t.id = team_id and t.owner_id = (select auth.uid())
    )
  );

drop policy if exists "owners update their players" on public.players;
create policy "owners update their players"
  on public.players for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid()) and
    exists (
      select 1 from public.teams t
      where t.id = team_id and t.owner_id = (select auth.uid())
    )
  );

drop policy if exists "owners delete their players" on public.players;
create policy "owners delete their players"
  on public.players for delete to authenticated
  using (owner_id = (select auth.uid()));

-- Cada perfil anônimo usa o papel authenticated no Supabase.
-- Os times e jogadores são públicos para leitura, mas só o dono pode criar/alterar os próprios dados.
