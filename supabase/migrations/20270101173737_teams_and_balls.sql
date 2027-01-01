-- Accounts and saved play for the one-device app (Jan 2027 direction).
--
-- A "team" is the two partners. Today one shared sign-in owns a team (team_users);
-- partner records (partners) are separate from sign-ins so each partner can link
-- their own account later without reshaping anything.
--
-- Built-in categories, scenarios and answer options stay in lib/content.ts and are
-- stored here by key. Slots: 0 = player_a, 1 = player_b.
--
-- These sit next to the archived v1 tables (profiles, sessions, check_ins, ...),
-- which are left untouched.

create schema if not exists private;

-- Teams ----------------------------------------------------------------------

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  timezone text not null default 'UTC',
  email_reminders boolean not null default false
);

create table public.team_users (
  team_id uuid not null references public.teams (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (team_id, user_id)
);
create index team_users_user_id_idx on public.team_users (user_id);

create table public.partners (
  team_id uuid not null references public.teams (id) on delete cascade,
  slot smallint not null check (slot in (0, 1)),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  -- Set when a partner links their own sign-in (later).
  user_id uuid references auth.users (id) on delete set null,
  primary key (team_id, slot)
);
create index partners_user_id_idx on public.partners (user_id);

-- Access check used by every policy. Lives outside the exposed schema.
create function private.is_team_member(p_team_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.team_users tu
    where tu.team_id = p_team_id and tu.user_id = (select auth.uid())
  );
$$;
revoke all on function private.is_team_member(uuid) from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_team_member(uuid) to authenticated;

-- A team's own topics ("choose your own adventure") ---------------------------

create table public.custom_categories (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  created_at timestamptz not null default now(),
  unique (id, team_id)
);
create index custom_categories_team_id_idx on public.custom_categories (team_id);

create table public.custom_scenarios (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null,
  -- Under a built-in category (slug from lib/content.ts) or one of the team's own.
  category_slug text,
  custom_category_id uuid,
  text text not null check (char_length(btrim(text)) between 1 and 200),
  created_at timestamptz not null default now(),
  unique (id, team_id),
  foreign key (team_id) references public.teams (id) on delete cascade,
  foreign key (custom_category_id, team_id)
    references public.custom_categories (id, team_id) on delete cascade,
  check ((category_slug is null) <> (custom_category_id is null))
);
create index custom_scenarios_team_id_idx on public.custom_scenarios (team_id);
create index custom_scenarios_custom_category_idx on public.custom_scenarios (custom_category_id);

-- Conversations (one topic per run) and each partner's answers ---------------

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  category_slug text,
  custom_category_id uuid,
  scenario_id text,
  custom_scenario_id uuid,
  -- The topic wording as shown, so history reads right even if content changes.
  topic_text text not null check (char_length(btrim(topic_text)) between 1 and 200),
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (id, team_id),
  foreign key (custom_category_id, team_id)
    references public.custom_categories (id, team_id) on delete set null (custom_category_id),
  foreign key (custom_scenario_id, team_id)
    references public.custom_scenarios (id, team_id) on delete set null (custom_scenario_id)
);
create index conversations_team_id_idx on public.conversations (team_id, created_at desc);
create index conversations_custom_category_idx on public.conversations (custom_category_id);
create index conversations_custom_scenario_idx on public.conversations (custom_scenario_id);

create table public.conversation_answers (
  conversation_id uuid not null,
  team_id uuid not null,
  slot smallint not null check (slot in (0, 1)),
  who text not null check (who in ('player_a', 'player_b', 'both_share', 'nobody', 'not_sure')),
  why text[] not null default '{}' check (cardinality(why) <= 3),
  help text[] not null default '{}' check (cardinality(help) <= 3),
  created_at timestamptz not null default now(),
  primary key (conversation_id, slot),
  foreign key (conversation_id, team_id)
    references public.conversations (id, team_id) on delete cascade
);
create index conversation_answers_team_id_idx on public.conversation_answers (team_id);

-- Balls: a responsibility someone owns, its check-in plan and its history ----

create table public.balls (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams (id) on delete cascade,
  conversation_id uuid,
  topic_text text not null check (char_length(btrim(topic_text)) between 1 and 200),
  checkin_frequency text check (checkin_frequency in ('weekly', 'biweekly')),
  checkin_weekday smallint check (checkin_weekday between 0 and 6), -- 0 = Sunday
  checkin_time time,
  timezone text,
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  unique (id, team_id),
  foreign key (conversation_id, team_id)
    references public.conversations (id, team_id) on delete set null (conversation_id),
  check (
    (checkin_frequency is null and checkin_weekday is null and checkin_time is null)
    or (checkin_frequency is not null and checkin_weekday is not null and checkin_time is not null)
  )
);
create index balls_team_id_idx on public.balls (team_id, created_at desc);
create index balls_conversation_id_idx on public.balls (conversation_id);

create table public.ball_holders (
  id uuid primary key default gen_random_uuid(),
  ball_id uuid not null,
  team_id uuid not null,
  slot smallint not null check (slot in (0, 1)),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  foreign key (ball_id, team_id) references public.balls (id, team_id) on delete cascade,
  check (ended_at is null or ended_at >= started_at)
);
create unique index ball_holders_one_current on public.ball_holders (ball_id) where ended_at is null;
create index ball_holders_ball_id_idx on public.ball_holders (ball_id, started_at);
create index ball_holders_team_id_idx on public.ball_holders (team_id);

create table public.ball_check_ins (
  id uuid primary key default gen_random_uuid(),
  ball_id uuid not null,
  team_id uuid not null,
  checked_in_at timestamptz not null default now(),
  owner_changed boolean not null,
  foreign key (ball_id, team_id) references public.balls (id, team_id) on delete cascade
);
create index ball_check_ins_ball_id_idx on public.ball_check_ins (ball_id, checked_in_at desc);
create index ball_check_ins_team_id_idx on public.ball_check_ins (team_id);

-- Row level security -----------------------------------------------------------

alter table public.teams enable row level security;
alter table public.team_users enable row level security;
alter table public.partners enable row level security;
alter table public.custom_categories enable row level security;
alter table public.custom_scenarios enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_answers enable row level security;
alter table public.balls enable row level security;
alter table public.ball_holders enable row level security;
alter table public.ball_check_ins enable row level security;

create policy "Members read their team" on public.teams
  for select to authenticated using ((select private.is_team_member(id)));
create policy "Members update their team" on public.teams
  for update to authenticated
  using ((select private.is_team_member(id)))
  with check ((select private.is_team_member(id)));

-- Memberships are created by create_team (and, later, partner linking).
create policy "Members see their team's sign-ins" on public.team_users
  for select to authenticated using ((select private.is_team_member(team_id)));

create policy "Members read partners" on public.partners
  for select to authenticated using ((select private.is_team_member(team_id)));
create policy "Members rename partners" on public.partners
  for update to authenticated
  using ((select private.is_team_member(team_id)))
  with check ((select private.is_team_member(team_id)));

do $$
declare t text;
begin
  foreach t in array array[
    'custom_categories', 'custom_scenarios', 'conversations', 'conversation_answers',
    'balls', 'ball_holders', 'ball_check_ins'
  ] loop
    execute format(
      'create policy "Members manage rows" on public.%I for all to authenticated
         using ((select private.is_team_member(team_id)))
         with check ((select private.is_team_member(team_id)))', t);
  end loop;
end $$;

grant select, update on public.teams to authenticated;
grant select on public.team_users to authenticated;
grant select, update (name) on public.partners to authenticated;
grant select, insert, update, delete on
  public.custom_categories, public.custom_scenarios, public.conversations,
  public.conversation_answers, public.balls, public.ball_holders, public.ball_check_ins
  to authenticated;
revoke all on
  public.teams, public.team_users, public.partners, public.custom_categories,
  public.custom_scenarios, public.conversations, public.conversation_answers,
  public.balls, public.ball_holders, public.ball_check_ins
  from anon;

-- Creating a team --------------------------------------------------------------

-- Makes a team with its two partners and links the caller's sign-in to it.
-- Returns the new team's id.
create function public.create_team(name_a text, name_b text, tz text default 'UTC')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_team uuid;
begin
  if v_user is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;

  insert into public.teams (timezone) values (coalesce(nullif(btrim(tz), ''), 'UTC'))
    returning id into v_team;
  insert into public.team_users (team_id, user_id) values (v_team, v_user);
  insert into public.partners (team_id, slot, name)
    values (v_team, 0, btrim(name_a)), (v_team, 1, btrim(name_b));
  return v_team;
end;
$$;
revoke all on function public.create_team(text, text, text) from public, anon;
grant execute on function public.create_team(text, text, text) to authenticated;
