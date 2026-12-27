-- KorfStat Pro — initial Supabase schema
--
-- Creates the tables, indexes, RLS policies and RPCs used by the client:
--   clubs, club_members, subscriptions, matches, match_events
--   RPC create_club_with_owner(p_name, p_short_name, p_primary_color)
--   RPC lookup_club_by_invite(p_club_id)
--
-- Row Level Security is enabled on every table. Anonymous access is denied.
-- Authenticated users can only see their own matches/events and the data of
-- clubs they belong to. The service_role key used by scripts/backfillToSupabase.js
-- bypasses RLS by design.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 150),
  short_name text check (short_name is null or char_length(btrim(short_name)) <= 20),
  primary_color text not null default '#4f46e5'
    check (primary_color ~ '^#[0-9A-Fa-f]{3}([0-9A-Fa-f]{3})?$'),
  secondary_color text
    check (secondary_color is null or secondary_color ~ '^#[0-9A-Fa-f]{3}([0-9A-Fa-f]{3})?$'),
  logo_url text,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.clubs is 'Korfball clubs. Club id doubles as the temporary invite code in ClubOnboarding.tsx.';

create table public.club_members (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'viewer'
    check (role in ('owner', 'admin', 'scorer', 'viewer')),
  created_at timestamptz not null default now(),
  unique (club_id, user_id)
);

comment on table public.club_members is 'Club membership and role (owner, admin, scorer, viewer).';

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null unique references public.clubs(id) on delete cascade,
  plan text not null default 'free'
    check (plan in ('free', 'starter', 'pro', 'elite')),
  status text not null default 'none'
    check (status in ('active', 'trialing', 'past_due', 'canceled', 'none')),
  trial_ends_at timestamptz,
  current_period_ends_at timestamptz,
  stripe_customer_id text,
  stripe_subscription_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.subscriptions is 'One subscription row per club (free by default, created by create_club_with_owner).';

create table public.matches (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  club_id uuid references public.clubs(id) on delete set null,
  home_team_name text not null default 'Home',
  away_team_name text not null default 'Away',
  home_score integer not null default 0 check (home_score >= 0),
  away_score integer not null default 0 check (away_score >= 0),
  match_date bigint check (match_date is null or match_date >= 0),
  status text not null default 'SETUP'
    check (status in ('SETUP', 'ACTIVE', 'FINISHED')),
  data_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.matches is 'Match summaries plus the full MatchState blob (data_json).';
comment on column public.matches.match_date is 'Epoch milliseconds from MatchState.date (not a timestamptz).';
comment on column public.matches.data_json is 'Full MatchState JSON blob written by SyncService.syncMatch().';

create table public.match_events (
  id uuid primary key,
  match_id uuid not null references public.matches(id) on delete cascade,
  club_id uuid references public.clubs(id) on delete set null,
  user_id uuid references auth.users(id) on delete set null,
  seq integer not null check (seq >= 0),
  event_json jsonb not null,
  created_at timestamptz not null default now()
);

comment on table public.match_events is 'Individual MatchEvent rows queued by SyncService.queueEvent() and upserted by event id.';

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

create index club_members_user_id_idx on public.club_members (user_id);
create index club_members_club_id_role_idx on public.club_members (club_id, role);
create index matches_club_id_updated_at_idx on public.matches (club_id, updated_at desc);
create index matches_user_id_updated_at_idx on public.matches (user_id, updated_at desc);
create index match_events_match_id_seq_idx on public.match_events (match_id, seq);
create index match_events_club_id_idx on public.match_events (club_id);

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger clubs_set_updated_at
  before update on public.clubs
  for each row execute function public.set_updated_at();

create trigger subscriptions_set_updated_at
  before update on public.subscriptions
  for each row execute function public.set_updated_at();

create trigger matches_set_updated_at
  before update on public.matches
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- RLS helper
-- ---------------------------------------------------------------------------

-- SECURITY DEFINER so RLS policies can check membership without recursively
-- evaluating the club_members policies themselves.
create or replace function public.has_club_role(p_club_id uuid, p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.club_members cm
    where cm.club_id = p_club_id
      and cm.user_id = auth.uid()
      and cm.role = any (p_roles)
  );
$$;

revoke all on function public.has_club_role(uuid, text[]) from public;
grant execute on function public.has_club_role(uuid, text[]) to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.clubs enable row level security;
alter table public.club_members enable row level security;
alter table public.subscriptions enable row level security;
alter table public.matches enable row level security;
alter table public.match_events enable row level security;

-- clubs: members can read their club; owner/admin can update; owner can delete.
-- Clubs are created only through the create_club_with_owner() RPC below.
create policy "Club members can view their club"
  on public.clubs for select to authenticated
  using (public.has_club_role(id, array['owner', 'admin', 'scorer', 'viewer']));

create policy "Club owners and admins can update their club"
  on public.clubs for update to authenticated
  using (public.has_club_role(id, array['owner', 'admin']))
  with check (public.has_club_role(id, array['owner', 'admin']));

create policy "Club owners can delete their club"
  on public.clubs for delete to authenticated
  using (public.has_club_role(id, array['owner']));

-- club_members: members can read the roster. A user can add themselves as a
-- scorer with the club UUID (the current invite-code flow). Owner/admin can
-- add non-owner roles and remove non-owner members. Only the owner can change
-- roles, and the owner row cannot be removed (prevents losing the last owner).
create policy "Club members can view club memberships"
  on public.club_members for select to authenticated
  using (public.has_club_role(club_id, array['owner', 'admin', 'scorer', 'viewer']));

create policy "Users can join a club as scorer with its invite id"
  on public.club_members for insert to authenticated
  with check (user_id = auth.uid() and role = 'scorer');

create policy "Club owners and admins can add members"
  on public.club_members for insert to authenticated
  with check (
    public.has_club_role(club_id, array['owner', 'admin'])
    and role in ('admin', 'scorer', 'viewer')
  );

create policy "Club owners and admins can update members"
  on public.club_members for update to authenticated
  using (
    public.has_club_role(club_id, array['owner'])
    or (public.has_club_role(club_id, array['admin']) and role <> 'owner')
  )
  with check (
    public.has_club_role(club_id, array['owner'])
    or (public.has_club_role(club_id, array['admin']) and role in ('admin', 'scorer', 'viewer'))
  );

create policy "Club owners and admins can remove non-owner members"
  on public.club_members for delete to authenticated
  using (
    (public.has_club_role(club_id, array['owner', 'admin']) and role <> 'owner')
    or (user_id = auth.uid() and role <> 'owner')
  );

-- subscriptions: every club member can read the plan; only the owner can change
-- billing data. Stripe/service-role writes bypass RLS.
create policy "Club members can view subscription"
  on public.subscriptions for select to authenticated
  using (public.has_club_role(club_id, array['owner', 'admin', 'scorer', 'viewer']));

create policy "Club owners can create subscription"
  on public.subscriptions for insert to authenticated
  with check (public.has_club_role(club_id, array['owner']));

create policy "Club owners can update subscription"
  on public.subscriptions for update to authenticated
  using (public.has_club_role(club_id, array['owner']))
  with check (public.has_club_role(club_id, array['owner']));

create policy "Club owners can delete subscription"
  on public.subscriptions for delete to authenticated
  using (public.has_club_role(club_id, array['owner']));

-- matches: members of the owning club can read; owner/admin/scorer can write.
-- Personal matches with club_id = NULL are visible only to their user_id.
create policy "Club members and owners can view matches"
  on public.matches for select to authenticated
  using (
    user_id = auth.uid()
    or (
      club_id is not null
      and public.has_club_role(club_id, array['owner', 'admin', 'scorer', 'viewer'])
    )
  );

create policy "Club owners, admins and scorers can create matches"
  on public.matches for insert to authenticated
  with check (
    user_id = auth.uid()
    and (
      club_id is null
      or public.has_club_role(club_id, array['owner', 'admin', 'scorer'])
    )
  );

create policy "Club owners, admins and scorers can update matches"
  on public.matches for update to authenticated
  using (
    user_id = auth.uid()
    or (
      club_id is not null
      and public.has_club_role(club_id, array['owner', 'admin', 'scorer'])
    )
  )
  with check (
    user_id = auth.uid()
    or (
      club_id is not null
      and public.has_club_role(club_id, array['owner', 'admin', 'scorer'])
    )
  );

create policy "Club owners, admins and scorers can delete matches"
  on public.matches for delete to authenticated
  using (
    user_id = auth.uid()
    or (
      club_id is not null
      and public.has_club_role(club_id, array['owner', 'admin', 'scorer'])
    )
  );

-- match_events: access follows the parent match. Viewers can read; owner,
-- admin and scorer can insert/update/delete events for their club or personal
-- matches.
create policy "Match event access follows the match"
  on public.match_events for select to authenticated
  using (
    exists (
      select 1 from public.matches m
      where m.id = match_id
        and (
          m.user_id = auth.uid()
          or (
            m.club_id is not null
            and public.has_club_role(m.club_id, array['owner', 'admin', 'scorer', 'viewer'])
          )
        )
    )
  );

create policy "Club owners, admins and scorers can create match events"
  on public.match_events for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.matches m
      where m.id = match_id
        and (
          m.user_id = auth.uid()
          or (
            m.club_id is not null
            and public.has_club_role(m.club_id, array['owner', 'admin', 'scorer'])
          )
        )
    )
  );

create policy "Club owners, admins and scorers can update match events"
  on public.match_events for update to authenticated
  using (
    exists (
      select 1 from public.matches m
      where m.id = match_id
        and (
          m.user_id = auth.uid()
          or (
            m.club_id is not null
            and public.has_club_role(m.club_id, array['owner', 'admin', 'scorer'])
          )
        )
    )
  )
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.matches m
      where m.id = match_id
        and (
          m.user_id = auth.uid()
          or (
            m.club_id is not null
            and public.has_club_role(m.club_id, array['owner', 'admin', 'scorer'])
          )
        )
    )
  );

create policy "Club owners, admins and scorers can delete match events"
  on public.match_events for delete to authenticated
  using (
    exists (
      select 1 from public.matches m
      where m.id = match_id
        and (
          m.user_id = auth.uid()
          or (
            m.club_id is not null
            and public.has_club_role(m.club_id, array['owner', 'admin', 'scorer'])
          )
        )
    )
  );

-- ---------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------

-- Creates a club, makes the caller its owner, and creates a free subscription.
-- Called from components/ClubOnboarding.tsx.
create or replace function public.create_club_with_owner(
  p_name text,
  p_short_name text default null,
  p_primary_color text default '#4f46e5'
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_club_id uuid;
  v_short_name text := nullif(btrim(coalesce(p_short_name, '')), '');
  v_primary_color text := coalesce(nullif(btrim(coalesce(p_primary_color, '')), ''), '#4f46e5');
begin
  if v_user_id is null then
    raise exception 'Not authenticated' using errcode = '28000';
  end if;

  if p_name is null or char_length(btrim(p_name)) = 0 then
    raise exception 'Club name is required' using errcode = '22023';
  end if;

  insert into public.clubs (name, short_name, primary_color, created_by)
  values (btrim(p_name), v_short_name, v_primary_color, v_user_id)
  returning id into v_club_id;

  insert into public.club_members (club_id, user_id, role)
  values (v_club_id, v_user_id, 'owner');

  insert into public.subscriptions (club_id, plan, status)
  values (v_club_id, 'free', 'active');

  return v_club_id;
end;
$$;

revoke all on function public.create_club_with_owner(text, text, text) from public;
grant execute on function public.create_club_with_owner(text, text, text) to authenticated;

-- Lets an authenticated user look up a single club by its invite UUID without
-- granting blanket SELECT access to the clubs table.
create or replace function public.lookup_club_by_invite(p_club_id uuid)
returns table (id uuid, name text)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select c.id, c.name
  from public.clubs c
  where c.id = p_club_id;
$$;

revoke all on function public.lookup_club_by_invite(uuid) from public;
grant execute on function public.lookup_club_by_invite(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------

grant select, insert, update, delete on public.clubs, public.club_members,
  public.subscriptions, public.matches, public.match_events to authenticated;

revoke all on public.clubs, public.club_members, public.subscriptions,
  public.matches, public.match_events from anon;
