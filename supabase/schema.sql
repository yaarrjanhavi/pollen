-- ============================================================================
-- Pollen: Shared Pixel-Art Garden for Two
-- Supabase Postgres Schema, Row Level Security (RLS), RPCs, and Realtime
--
-- Run this entire script in your Supabase project's SQL Editor.
-- Prerequisite: Enable "Allow anonymous sign-ins" in
--   Authentication -> Providers -> Anonymous Sign-Ins.
-- ============================================================================

-- 1. TABLES ------------------------------------------------------------------

create table if not exists public.gardens (
  id uuid primary key default gen_random_uuid(),
  invite_code text not null unique,
  plant_type text not null check (
    plant_type in ('cherry_blossom', 'sunflower', 'tulip', 'cactus', 'bonsai')
  ),
  total_points integer not null default 0 check (total_points >= 0),
  shared_streak integer not null default 0 check (shared_streak >= 0),
  best_streak integer not null default 0 check (best_streak >= 0),
  last_double_date date,
  last_watered_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  garden_id uuid not null references public.gardens(id) on delete cascade,
  user_id uuid not null,
  name text not null check (char_length(trim(name)) between 1 and 24),
  role integer not null check (role in (1, 2)),
  timezone text not null default 'UTC',
  last_watered_at timestamptz,
  last_watered_date date,
  -- Stored as SHA-256 hex so even a member cannot read their partner's secret code.
  recovery_code_hash text not null,
  joined_at timestamptz not null default now(),
  unique (garden_id, role),
  unique (garden_id, user_id)
);

create table if not exists public.waterings (
  id uuid primary key default gen_random_uuid(),
  garden_id uuid not null references public.gardens(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  local_date date not null,
  points_awarded integer not null default 1 check (points_awarded in (1, 2)),
  is_double_bloom boolean not null default false,
  paired_with uuid references public.waterings(id) on delete set null,
  watered_at timestamptz not null default now(),
  -- Enforces at most 1 watering per member per local calendar day.
  unique (member_id, local_date)
);

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  garden_id uuid not null references public.gardens(id) on delete cascade,
  member_id uuid not null references public.members(id) on delete cascade,
  kind text not null default 'note' check (kind in ('note', 'prompt', 'ping')),
  body text not null check (char_length(trim(body)) between 1 and 120),
  prompt_date date,
  prompt_question text,
  local_date date not null default current_date,
  created_at timestamptz not null default now()
);

-- At most one daily prompt answer per member per local date.
create unique index if not exists notes_one_prompt_per_day
  on public.notes (member_id, prompt_date)
  where kind = 'prompt';

create index if not exists idx_members_user_id on public.members (user_id);
create index if not exists idx_waterings_garden_date on public.waterings (garden_id, local_date desc);
create index if not exists idx_notes_garden_created on public.notes (garden_id, kind, created_at desc);

-- 2. RLS HELPERS -------------------------------------------------------------

create or replace function public.is_garden_member(gid uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.members m
    where m.garden_id = gid
      and m.user_id = auth.uid()
  );
$$;

create or replace function public.is_my_member(mid uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.members m
    where m.id = mid
      and m.user_id = auth.uid()
  );
$$;

-- 3. ROW LEVEL SECURITY ------------------------------------------------------

alter table public.gardens enable row level security;
alter table public.members enable row level security;
alter table public.waterings enable row level security;
alter table public.notes enable row level security;

-- GARDENS: only members of a garden can read it. Mutations happen via RPCs.
drop policy if exists "gardens_select_member" on public.gardens;
create policy "gardens_select_member"
  on public.gardens for select
  to authenticated
  using (public.is_garden_member(id));

-- MEMBERS: members can read fellow members in their own garden, and update own profile.
drop policy if exists "members_select_garden" on public.members;
create policy "members_select_garden"
  on public.members for select
  to authenticated
  using (public.is_garden_member(garden_id));

drop policy if exists "members_update_self" on public.members;
create policy "members_update_self"
  on public.members for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- WATERINGS: members can read waterings for their garden only.
drop policy if exists "waterings_select_garden" on public.waterings;
create policy "waterings_select_garden"
  on public.waterings for select
  to authenticated
  using (public.is_garden_member(garden_id));

-- NOTES: members can read/create notes in their garden, and delete their own.
drop policy if exists "notes_select_garden" on public.notes;
create policy "notes_select_garden"
  on public.notes for select
  to authenticated
  using (public.is_garden_member(garden_id));

drop policy if exists "notes_insert_member" on public.notes;
create policy "notes_insert_member"
  on public.notes for insert
  to authenticated
  with check (
    public.is_garden_member(garden_id)
    and public.is_my_member(member_id)
  );

drop policy if exists "notes_delete_self" on public.notes;
create policy "notes_delete_self"
  on public.notes for delete
  to authenticated
  using (public.is_my_member(member_id));

-- 4. INTERNAL CODE GENERATORS ------------------------------------------------

create or replace function public._random_code(p_len integer)
returns text
language plpgsql
as $$
declare
  v_chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_out text := '';
  v_i integer;
  v_idx integer;
begin
  for v_i in 1..p_len loop
    v_idx := 1 + floor(random() * length(v_chars))::integer;
    v_out := v_out || substr(v_chars, v_idx, 1);
  end loop;
  return v_out;
end;
$$;

create or replace function public._hash_code(p_code text)
returns text
language sql
immutable
as $$
  select encode(sha256(convert_to(upper(trim(p_code)), 'UTF8')), 'hex');
$$;

-- 5. RPCs (ATOMIC & SECURITY DEFINER) ---------------------------------------

-- Create a new garden and seat Person A (role = 1).
create or replace function public.create_garden(
  p_name text,
  p_plant_type text,
  p_timezone text default 'UTC'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clean_name text := trim(coalesce(p_name, ''));
  v_invite text;
  v_recovery text;
  v_garden public.gardens;
  v_member public.members;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;
  if char_length(v_clean_name) < 1 or char_length(v_clean_name) > 24 then
    raise exception 'INVALID_NAME';
  end if;

  -- Generate unique 6-character invite code
  loop
    v_invite := public._random_code(6);
    exit when not exists (select 1 from public.gardens where invite_code = v_invite);
  end loop;

  v_recovery := 'PLN-' || public._random_code(4) || '-' || public._random_code(4);

  insert into public.gardens (invite_code, plant_type)
  values (v_invite, p_plant_type)
  returning * into v_garden;

  insert into public.members (garden_id, user_id, name, role, timezone, recovery_code_hash)
  values (
    v_garden.id,
    v_uid,
    v_clean_name,
    1,
    coalesce(nullif(trim(p_timezone), ''), 'UTC'),
    public._hash_code(v_recovery)
  )
  returning * into v_member;

  return jsonb_build_object(
    'garden', row_to_json(v_garden),
    'member', jsonb_build_object(
      'id', v_member.id,
      'garden_id', v_member.garden_id,
      'user_id', v_member.user_id,
      'name', v_member.name,
      'role', v_member.role,
      'timezone', v_member.timezone,
      'last_watered_at', v_member.last_watered_at,
      'last_watered_date', v_member.last_watered_date,
      'joined_at', v_member.joined_at
    ),
    'recovery_code', v_recovery
  );
end;
$$;

-- Safe invite preview: leaks NO data when a garden already has 2 members.
create or replace function public.peek_invite(p_invite_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(trim(coalesce(p_invite_code, '')));
  v_garden public.gardens;
  v_count integer;
  v_creator_name text;
  v_already_member boolean;
begin
  select * into v_garden
  from public.gardens
  where invite_code = v_code;

  if not found then
    return jsonb_build_object('found', false);
  end if;

  select count(*) into v_count
  from public.members
  where garden_id = v_garden.id;

  v_already_member := exists (
    select 1 from public.members
    where garden_id = v_garden.id and user_id = v_uid
  );

  if v_count >= 2 and not v_already_member then
    return jsonb_build_object('found', true, 'is_full', true, 'already_member', false);
  end if;

  select name into v_creator_name
  from public.members
  where garden_id = v_garden.id and role = 1
  limit 1;

  return jsonb_build_object(
    'found', true,
    'is_full', v_count >= 2,
    'already_member', v_already_member,
    'garden_id', v_garden.id,
    'plant_type', v_garden.plant_type,
    'creator_name', v_creator_name
  );
end;
$$;

-- Join an existing garden as Person B (role = 2). Blocks 3rd person.
create or replace function public.join_garden(
  p_invite_code text,
  p_name text,
  p_timezone text default 'UTC'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_code text := upper(trim(coalesce(p_invite_code, '')));
  v_clean_name text := trim(coalesce(p_name, ''));
  v_garden public.gardens;
  v_member public.members;
  v_count integer;
  v_recovery text;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  select * into v_garden
  from public.gardens
  where invite_code = v_code
  for update;

  if not found then
    raise exception 'GARDEN_NOT_FOUND';
  end if;

  -- If this user already belongs to the garden, return their membership.
  select * into v_member
  from public.members
  where garden_id = v_garden.id and user_id = v_uid;

  if found then
    return jsonb_build_object(
      'garden', row_to_json(v_garden),
      'member', jsonb_build_object(
        'id', v_member.id,
        'garden_id', v_member.garden_id,
        'user_id', v_member.user_id,
        'name', v_member.name,
        'role', v_member.role,
        'timezone', v_member.timezone,
        'last_watered_at', v_member.last_watered_at,
        'last_watered_date', v_member.last_watered_date,
        'joined_at', v_member.joined_at
      )
    );
  end if;

  select count(*) into v_count
  from public.members
  where garden_id = v_garden.id;

  if v_count >= 2 then
    raise exception 'GARDEN_FULL';
  end if;

  if char_length(v_clean_name) < 1 or char_length(v_clean_name) > 24 then
    raise exception 'INVALID_NAME';
  end if;

  v_recovery := 'PLN-' || public._random_code(4) || '-' || public._random_code(4);

  insert into public.members (garden_id, user_id, name, role, timezone, recovery_code_hash)
  values (
    v_garden.id,
    v_uid,
    v_clean_name,
    2,
    coalesce(nullif(trim(p_timezone), ''), 'UTC'),
    public._hash_code(v_recovery)
  )
  returning * into v_member;

  return jsonb_build_object(
    'garden', row_to_json(v_garden),
    'member', jsonb_build_object(
      'id', v_member.id,
      'garden_id', v_member.garden_id,
      'user_id', v_member.user_id,
      'name', v_member.name,
      'role', v_member.role,
      'timezone', v_member.timezone,
      'last_watered_at', v_member.last_watered_at,
      'last_watered_date', v_member.last_watered_date,
      'joined_at', v_member.joined_at
    ),
    'recovery_code', v_recovery
  );
end;
$$;

-- Reclaim a member seat using a "save my garden" recovery code after clearing storage.
create or replace function public.recover_garden_member(p_recovery_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_hash text := public._hash_code(coalesce(p_recovery_code, ''));
  v_member public.members;
  v_garden public.gardens;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  select * into v_member
  from public.members
  where recovery_code_hash = v_hash
  for update;

  if not found then
    raise exception 'INVALID_RECOVERY_CODE';
  end if;

  update public.members
  set user_id = v_uid
  where id = v_member.id
  returning * into v_member;

  select * into v_garden
  from public.gardens
  where id = v_member.garden_id;

  return jsonb_build_object(
    'garden', row_to_json(v_garden),
    'member', jsonb_build_object(
      'id', v_member.id,
      'garden_id', v_member.garden_id,
      'user_id', v_member.user_id,
      'name', v_member.name,
      'role', v_member.role,
      'timezone', v_member.timezone,
      'last_watered_at', v_member.last_watered_at,
      'last_watered_date', v_member.last_watered_date,
      'joined_at', v_member.joined_at
    )
  );
end;
$$;

-- Water the plant once per local calendar day. Awards +1, or +2 total when both water.
create or replace function public.water_plant(
  p_garden_id uuid,
  p_local_date date,
  p_timezone text default 'UTC'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_garden public.gardens;
  v_member public.members;
  v_partner_watering public.waterings;
  v_new_watering public.waterings;
  v_is_double boolean := false;
  v_new_streak integer;
  v_new_best integer;
  v_new_last_double date;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  select * into v_garden
  from public.gardens
  where id = p_garden_id
  for update;

  if not found then
    raise exception 'GARDEN_NOT_FOUND';
  end if;

  select * into v_member
  from public.members
  where garden_id = p_garden_id and user_id = v_uid
  for update;

  if not found then
    raise exception 'NOT_A_MEMBER';
  end if;

  if exists (
    select 1 from public.waterings
    where member_id = v_member.id and local_date = p_local_date
  ) then
    raise exception 'ALREADY_WATERED_TODAY';
  end if;

  -- Check if the partner has an unpaired watering for today (or within 18h across timezones).
  select w.* into v_partner_watering
  from public.waterings w
  where w.garden_id = p_garden_id
    and w.member_id <> v_member.id
    and w.paired_with is null
    and (
      w.local_date = p_local_date
      or w.watered_at >= now() - interval '18 hours'
    )
  order by w.watered_at desc
  limit 1
  for update;

  if found then
    v_is_double := true;
  end if;

  insert into public.waterings (
    garden_id,
    member_id,
    local_date,
    points_awarded,
    is_double_bloom,
    paired_with
  )
  values (
    p_garden_id,
    v_member.id,
    p_local_date,
    1,
    v_is_double,
    case when v_is_double then v_partner_watering.id else null end
  )
  returning * into v_new_watering;

  v_new_streak := v_garden.shared_streak;
  v_new_best := v_garden.best_streak;
  v_new_last_double := v_garden.last_double_date;

  if v_is_double then
    update public.waterings
    set paired_with = v_new_watering.id,
        is_double_bloom = true
    where id = v_partner_watering.id;

    if v_garden.last_double_date = p_local_date then
      v_new_streak := greatest(v_garden.shared_streak, 1);
    elsif v_garden.last_double_date = (p_local_date - 1) then
      v_new_streak := v_garden.shared_streak + 1;
    else
      v_new_streak := 1;
    end if;

    v_new_best := greatest(v_garden.best_streak, v_new_streak);
    v_new_last_double := p_local_date;
  end if;

  update public.gardens
  set total_points = total_points + 1,
      shared_streak = v_new_streak,
      best_streak = v_new_best,
      last_double_date = v_new_last_double,
      last_watered_at = v_new_watering.watered_at
  where id = p_garden_id
  returning * into v_garden;

  update public.members
  set last_watered_at = v_new_watering.watered_at,
      last_watered_date = p_local_date,
      timezone = coalesce(nullif(trim(p_timezone), ''), timezone)
  where id = v_member.id
  returning * into v_member;

  return jsonb_build_object(
    'garden', row_to_json(v_garden),
    'watering', row_to_json(v_new_watering),
    'is_double_bloom', v_is_double
  );
end;
$$;

-- Send a rate-limited "thinking of you" sparkle/heart (max 5 per local day).
create or replace function public.send_ping(
  p_garden_id uuid,
  p_local_date date
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_member public.members;
  v_today_count integer;
  v_note public.notes;
begin
  if v_uid is null then
    raise exception 'AUTH_REQUIRED';
  end if;

  select * into v_member
  from public.members
  where garden_id = p_garden_id and user_id = v_uid;

  if not found then
    raise exception 'NOT_A_MEMBER';
  end if;

  select count(*) into v_today_count
  from public.notes
  where member_id = v_member.id
    and kind = 'ping'
    and local_date = p_local_date;

  if v_today_count >= 5 then
    raise exception 'PING_LIMIT_REACHED';
  end if;

  insert into public.notes (garden_id, member_id, kind, body, local_date)
  values (p_garden_id, v_member.id, 'ping', 'Thinking of you', p_local_date)
  returning * into v_note;

  return jsonb_build_object(
    'note', row_to_json(v_note),
    'remaining', 5 - (v_today_count + 1)
  );
end;
$$;

-- 6. REALTIME PUBLICATION ----------------------------------------------------

do $$
begin
  alter publication supabase_realtime
    add table public.gardens, public.members, public.waterings, public.notes;
exception
  when duplicate_object then
    null;
end $$;
