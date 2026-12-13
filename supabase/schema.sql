-- SYZ Chat: Supabase schema
-- Run this once in Supabase SQL Editor.
-- Then run update_2026-12.sql for timed freezes and the latest room rules.
-- After the first user signs in, grant yourself admin with the SQL at the bottom.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  role text not null default 'member' check (role in ('admin', 'member')),
  status text not null default 'active' check (status in ('active', 'frozen')),
  created_at timestamptz not null default now()
);

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid not null references public.profiles(id),
  action text not null,
  target_id text,
  detail jsonb,
  created_at timestamptz not null default now()
);

create index if not exists messages_room_created_idx
  on public.messages (room_id, created_at desc);
create index if not exists messages_user_created_idx
  on public.messages (user_id, created_at desc);

alter table public.messages replica identity full;
alter table public.profiles replica identity full;

insert into public.rooms (id, name, is_public)
values ('00000000-0000-0000-0000-000000000001', '公共大厅', true)
on conflict (id) do nothing;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username, status)
  values (
    new.id,
    coalesce(
      nullif(new.raw_user_meta_data->>'username', ''),
      split_part(coalesce(new.email, 'user'), '@', 1)
    ),
    'active'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.enforce_message_limits()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  account_status text;
  room_is_public boolean;
  minute_count integer;
  day_count integer;
begin
  perform pg_advisory_xact_lock(hashtext(new.user_id::text));

  select status into account_status
  from public.profiles
  where id = new.user_id;

  if account_status is null or account_status <> 'active' then
    raise exception 'account_frozen';
  end if;

  select is_public into room_is_public
  from public.rooms
  where id = new.room_id;

  if room_is_public is not true then
    raise exception 'room_not_public';
  end if;

  select count(*) into minute_count
  from public.messages
  where user_id = new.user_id
    and created_at > now() - interval '1 minute';

  if minute_count >= 10 then
    raise exception 'rate_limit_minute';
  end if;

  select count(*) into day_count
  from public.messages
  where user_id = new.user_id
    and created_at > now() - interval '24 hours';

  if day_count >= 200 then
    raise exception 'rate_limit_day';
  end if;

  return new;
end;
$$;

drop trigger if exists before_message_insert on public.messages;
create trigger before_message_insert
before insert on public.messages
for each row execute procedure public.enforce_message_limits();

alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.messages enable row level security;
alter table public.audit_log enable row level security;

drop policy if exists "profiles read" on public.profiles;
create policy "profiles read"
on public.profiles for select
to authenticated
using (true);

drop policy if exists "profiles admin update" on public.profiles;
create policy "profiles admin update"
on public.profiles for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "rooms read" on public.rooms;
create policy "rooms read"
on public.rooms for select
to authenticated
using (true);

drop policy if exists "messages read" on public.messages;
create policy "messages read"
on public.messages for select
to authenticated
using (true);

drop policy if exists "messages insert" on public.messages;
create policy "messages insert"
on public.messages for insert
to authenticated
with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.profiles
    where id = auth.uid() and status = 'active'
  )
  and exists (
    select 1 from public.rooms
    where rooms.id = messages.room_id and rooms.is_public = true
  )
);

drop policy if exists "messages admin update" on public.messages;
create policy "messages admin update"
on public.messages for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "audit admin read" on public.audit_log;
create policy "audit admin read"
on public.audit_log for select
to authenticated
using (public.is_admin());

drop policy if exists "audit admin insert" on public.audit_log;
create policy "audit admin insert"
on public.audit_log for insert
to authenticated
with check (public.is_admin() and actor_id = auth.uid());

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select on public.rooms to authenticated;
grant select, insert, update, delete on public.messages to authenticated;
grant select, insert on public.audit_log to authenticated;

do $$
begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.profiles;
exception when duplicate_object then null;
end $$;

-- After you sign in for the first time, run this with your admin email:
-- Open registration is the default. To switch to invite-only later:
-- 1. disable public signups in Supabase Auth
-- 2. set allowSignup to false in assets/config.js
--
-- update public.profiles
-- set role = 'admin', status = 'active'
-- where id = (select id from auth.users where email = 'YOUR_EMAIL@example.com');


-- ============================================================
-- Private rooms (appended for fresh installs)
-- Existing projects can run private_rooms.sql alone.
-- ============================================================

-- SYZ Chat: private rooms, temporary/paid rooms, room codes.
-- Run this AFTER schema.sql in an existing project.
-- It is safe to run more than once.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- rooms ----

alter table public.rooms
  add column if not exists kind text not null default 'public'
    check (kind in ('public', 'temporary', 'paid', 'permanent')),
  add column if not exists owner_id uuid references public.profiles(id) on delete set null,
  add column if not exists expires_at timestamptz,
  add column if not exists max_members integer not null default 5
    check (max_members between 2 and 10);

update public.rooms
set kind = 'public', is_public = true, expires_at = null
where id = '00000000-0000-0000-0000-000000000001';

create table if not exists public.room_members (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table if not exists public.room_join_requests (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.rooms(id) on delete cascade,
  target_user_id uuid not null references public.profiles(id) on delete cascade,
  requested_by uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  created_at timestamptz not null default now(),
  decided_by uuid references public.profiles(id) on delete set null,
  decided_at timestamptz
);

create unique index if not exists room_join_requests_pending_idx
  on public.room_join_requests (room_id, target_user_id)
  where status = 'pending';

create table if not exists public.room_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  kind text not null check (kind in ('duration_30d', 'capacity_10')),
  duration_days integer not null default 30,
  capacity integer not null default 10,
  assigned_user_id uuid not null references public.profiles(id) on delete cascade,
  assigned_username text not null,
  status text not null default 'unused'
    check (status in ('unused', 'used', 'revoked')),
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days'),
  used_by uuid references public.profiles(id) on delete set null,
  used_at timestamptz,
  room_id uuid references public.rooms(id) on delete set null,
  note text
);

create index if not exists room_members_user_idx
  on public.room_members (user_id);
create index if not exists room_codes_assigned_idx
  on public.room_codes (assigned_user_id, status);
create index if not exists rooms_expiry_idx
  on public.rooms (expires_at)
  where kind <> 'public';

-- ------------------------------------------------------------ functions ----

create or replace function public.is_room_member(rid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.room_members
    where room_id = rid and user_id = auth.uid()
  );
$$;

create or replace function public.is_room_owner(rid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.rooms
    where id = rid and owner_id = auth.uid()
  );
$$;

create or replace function public.is_room_active(rid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.rooms
    where id = rid
      and (expires_at is null or expires_at > now())
  );
$$;

create or replace function public.create_temporary_room(p_name text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles;
  v_name text := btrim(coalesce(p_name, ''));
  v_room_id uuid;
  v_kind text;
  v_expires timestamptz;
  v_today_count integer;
begin
  if auth.uid() is null then raise exception 'not_logged_in'; end if;
  if char_length(v_name) < 1 or char_length(v_name) > 30 then
    raise exception 'invalid_room_name';
  end if;

  select * into v_profile from public.profiles where id = auth.uid();
  if not found then raise exception 'profile_missing'; end if;
  if v_profile.role <> 'admin' and v_profile.status <> 'active' then
    raise exception 'account_frozen';
  end if;

  if v_profile.role = 'admin' then
    v_kind := 'permanent';
    v_expires := null;
  else
    select count(*) into v_today_count
    from public.audit_log
    where actor_id = auth.uid()
      and action = 'create_room'
      and (created_at at time zone 'Asia/Shanghai')::date
        = (now() at time zone 'Asia/Shanghai')::date;

    if v_today_count >= 2 then
      raise exception 'room_daily_limit';
    end if;

    v_kind := 'temporary';
    v_expires := now() + interval '2 hours';
  end if;

  insert into public.rooms (name, is_public, kind, owner_id, expires_at, max_members)
  values (v_name, false, v_kind, auth.uid(), v_expires, 5)
  returning id into v_room_id;

  insert into public.room_members (room_id, user_id, role)
  values (v_room_id, auth.uid(), 'owner');

  insert into public.audit_log (actor_id, action, target_id, detail)
  values (auth.uid(), 'create_room', v_room_id::text,
    jsonb_build_object('name', v_name, 'kind', v_kind));

  return v_room_id;
end;
$$;

create or replace function public.check_code_attempt()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if auth.uid() is null then raise exception 'not_logged_in'; end if;
  select count(*) into v_count
  from public.audit_log
  where actor_id = auth.uid()
    and action = 'code_attempt'
    and created_at > now() - interval '1 minute';
  if v_count >= 6 then raise exception 'code_rate_limit'; end if;
  insert into public.audit_log (actor_id, action, target_id, detail)
  values (auth.uid(), 'code_attempt', null, null);
end;
$$;

create or replace function public.create_paid_room(p_name text, p_code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles;
  v_code public.room_codes;
  v_name text := btrim(coalesce(p_name, ''));
  v_room_id uuid;
begin
  if auth.uid() is null then raise exception 'not_logged_in'; end if;
  if char_length(v_name) < 1 or char_length(v_name) > 30 then
    raise exception 'invalid_room_name';
  end if;

  select * into v_profile from public.profiles where id = auth.uid();
  if not found then raise exception 'profile_missing'; end if;
  if v_profile.status <> 'active' then raise exception 'account_frozen'; end if;
  perform public.check_code_attempt();

  select * into v_code
  from public.room_codes
  where code = upper(btrim(coalesce(p_code, '')))
  for update;

  if not found then raise exception 'code_not_found'; end if;
  if v_code.status <> 'unused' then raise exception 'code_used'; end if;
  if v_code.expires_at <= now() then raise exception 'code_expired'; end if;
  if v_code.assigned_user_id <> auth.uid() then raise exception 'code_not_yours'; end if;
  if v_code.kind <> 'duration_30d' then raise exception 'wrong_code_type'; end if;

  insert into public.rooms (name, is_public, kind, owner_id, expires_at, max_members)
  values (v_name, false, 'paid', auth.uid(),
    now() + make_interval(days => v_code.duration_days), 5)
  returning id into v_room_id;

  insert into public.room_members (room_id, user_id, role)
  values (v_room_id, auth.uid(), 'owner');

  update public.room_codes
  set status = 'used', used_by = auth.uid(), used_at = now(), room_id = v_room_id
  where id = v_code.id;

  insert into public.audit_log (actor_id, action, target_id, detail)
  values (auth.uid(), 'create_paid_room', v_room_id::text,
    jsonb_build_object('name', v_name, 'days', v_code.duration_days));

  return v_room_id;
end;
$$;

create or replace function public.renew_room(p_room_id uuid, p_code text)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms;
  v_code public.room_codes;
  v_new_expires timestamptz;
begin
  select * into v_room from public.rooms where id = p_room_id for update;
  if not found then raise exception 'room_not_found'; end if;
  if v_room.kind not in ('paid', 'temporary') then raise exception 'not_renewable'; end if;
  if v_room.expires_at is not null and v_room.expires_at <= now() then
    raise exception 'room_expired';
  end if;
  if v_room.owner_id <> auth.uid() and not public.is_admin() then
    raise exception 'not_room_owner';
  end if;
  perform public.check_code_attempt();

  select * into v_code
  from public.room_codes
  where code = upper(btrim(coalesce(p_code, '')))
  for update;

  if not found then raise exception 'code_not_found'; end if;
  if v_code.status <> 'unused' then raise exception 'code_used'; end if;
  if v_code.expires_at <= now() then raise exception 'code_expired'; end if;
  if v_code.kind <> 'duration_30d' then raise exception 'wrong_code_type'; end if;
  if v_code.assigned_user_id <> auth.uid() and not public.is_admin() then
    raise exception 'code_not_yours';
  end if;

  if v_room.kind = 'temporary' then
    v_new_expires := now() + make_interval(days => v_code.duration_days);
    update public.rooms
    set kind = 'paid', expires_at = v_new_expires
    where id = p_room_id;
  else
    v_new_expires := v_room.expires_at + make_interval(days => v_code.duration_days);
    update public.rooms
    set expires_at = v_new_expires
    where id = p_room_id;
  end if;

  update public.room_codes
  set status = 'used', used_by = auth.uid(), used_at = now(), room_id = p_room_id
  where id = v_code.id;

  insert into public.audit_log (actor_id, action, target_id, detail)
  values (auth.uid(), 'renew_room', p_room_id::text,
    jsonb_build_object('days', v_code.duration_days));

  return v_new_expires;
end;
$$;

create or replace function public.upgrade_room_capacity(p_room_id uuid, p_code text)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms;
  v_code public.room_codes;
begin
  select * into v_room from public.rooms where id = p_room_id for update;
  if not found then raise exception 'room_not_found'; end if;
  if v_room.kind = 'public' then raise exception 'public_room'; end if;
  if v_room.expires_at is not null and v_room.expires_at <= now() then
    raise exception 'room_expired';
  end if;
  if v_room.owner_id <> auth.uid() and not public.is_admin() then
    raise exception 'not_room_owner';
  end if;
  if v_room.max_members >= 10 then raise exception 'capacity_max'; end if;
  perform public.check_code_attempt();

  select * into v_code
  from public.room_codes
  where code = upper(btrim(coalesce(p_code, '')))
  for update;

  if not found then raise exception 'code_not_found'; end if;
  if v_code.status <> 'unused' then raise exception 'code_used'; end if;
  if v_code.expires_at <= now() then raise exception 'code_expired'; end if;
  if v_code.kind <> 'capacity_10' then raise exception 'wrong_code_type'; end if;
  if v_code.assigned_user_id <> auth.uid() and not public.is_admin() then
    raise exception 'code_not_yours';
  end if;

  update public.rooms set max_members = 10 where id = p_room_id;

  update public.room_codes
  set status = 'used', used_by = auth.uid(), used_at = now(), room_id = p_room_id
  where id = v_code.id;

  insert into public.audit_log (actor_id, action, target_id, detail)
  values (auth.uid(), 'upgrade_capacity', p_room_id::text,
    jsonb_build_object('capacity', 10));

  return 10;
end;
$$;

create or replace function public.add_room_member(p_room_id uuid, p_username text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms;
  v_target public.profiles;
  v_count integer;
begin
  select * into v_room from public.rooms where id = p_room_id for update;
  if not found then raise exception 'room_not_found'; end if;
  if v_room.owner_id <> auth.uid() and not public.is_admin() then
    raise exception 'not_room_owner';
  end if;
  if v_room.expires_at is not null and v_room.expires_at <= now() then
    raise exception 'room_expired';
  end if;

  select * into v_target from public.profiles
  where lower(username) = lower(btrim(coalesce(p_username, '')))
  limit 1;
  if not found then raise exception 'user_not_found'; end if;

  if exists (
    select 1 from public.room_members
    where room_id = p_room_id and user_id = v_target.id
  ) then
    raise exception 'already_member';
  end if;

  select count(*) into v_count
  from public.room_members
  where room_id = p_room_id;

  if v_count >= v_room.max_members then raise exception 'room_full'; end if;

  insert into public.room_members (room_id, user_id, role)
  values (p_room_id, v_target.id, 'member');

  delete from public.room_join_requests
  where room_id = p_room_id and target_user_id = v_target.id and status = 'pending';

  insert into public.audit_log (actor_id, action, target_id, detail)
  values (auth.uid(), 'add_member', p_room_id::text,
    jsonb_build_object('username', v_target.username));

  return v_target.id;
end;
$$;

create or replace function public.request_join(p_room_id uuid, p_username text)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms;
  v_target public.profiles;
  v_request_id bigint;
begin
  select * into v_room from public.rooms where id = p_room_id;
  if not found then raise exception 'room_not_found'; end if;
  if not public.is_room_member(p_room_id) and not public.is_admin() then
    raise exception 'not_room_member';
  end if;
  if v_room.expires_at is not null and v_room.expires_at <= now() then
    raise exception 'room_expired';
  end if;

  select * into v_target from public.profiles
  where lower(username) = lower(btrim(coalesce(p_username, '')))
  limit 1;
  if not found then raise exception 'user_not_found'; end if;

  if exists (
    select 1 from public.room_members
    where room_id = p_room_id and user_id = v_target.id
  ) then
    raise exception 'already_member';
  end if;

  insert into public.room_join_requests (room_id, target_user_id, requested_by)
  values (p_room_id, v_target.id, auth.uid())
  returning id into v_request_id;

  insert into public.audit_log (actor_id, action, target_id, detail)
  values (auth.uid(), 'request_join', p_room_id::text,
    jsonb_build_object('username', v_target.username));

  return v_request_id;
end;
$$;

create or replace function public.approve_join_request(p_request_id bigint, p_approve boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_request public.room_join_requests;
  v_room public.rooms;
  v_count integer;
begin
  select * into v_request
  from public.room_join_requests
  where id = p_request_id and status = 'pending'
  for update;

  if not found then raise exception 'request_not_found'; end if;

  select * into v_room from public.rooms where id = v_request.room_id for update;
  if not found then raise exception 'room_not_found'; end if;
  if v_room.owner_id <> auth.uid() and not public.is_admin() then
    raise exception 'not_room_owner';
  end if;

  if p_approve then
    if v_room.expires_at is not null and v_room.expires_at <= now() then
      raise exception 'room_expired';
    end if;
    select count(*) into v_count
    from public.room_members
    where room_id = v_request.room_id;
    if v_count >= v_room.max_members then raise exception 'room_full'; end if;

    insert into public.room_members (room_id, user_id, role)
    values (v_request.room_id, v_request.target_user_id, 'member')
    on conflict do nothing;
  end if;

  update public.room_join_requests
  set status = case when p_approve then 'approved' else 'rejected' end,
      decided_by = auth.uid(),
      decided_at = now()
  where id = p_request_id;

  insert into public.audit_log (actor_id, action, target_id, detail)
  values (auth.uid(),
    case when p_approve then 'approve_join' else 'reject_join' end,
    v_request.room_id::text,
    jsonb_build_object('request_id', p_request_id));
end;
$$;

create or replace function public.remove_room_member(p_room_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms;
  v_target public.profiles;
begin
  select * into v_room from public.rooms where id = p_room_id for update;
  if not found then raise exception 'room_not_found'; end if;
  if v_room.owner_id <> auth.uid() and not public.is_admin() then
    raise exception 'not_room_owner';
  end if;
  if p_user_id = v_room.owner_id then raise exception 'cannot_remove_owner'; end if;

  select * into v_target from public.profiles where id = p_user_id;
  if not found then raise exception 'user_not_found'; end if;
  if v_target.role = 'admin' and not public.is_admin() then
    raise exception 'cannot_remove_admin';
  end if;

  delete from public.room_members
  where room_id = p_room_id and user_id = p_user_id;

  insert into public.audit_log (actor_id, action, target_id, detail)
  values (auth.uid(), 'remove_member', p_room_id::text,
    jsonb_build_object('username', v_target.username));
end;
$$;

create or replace function public.leave_room(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms;
begin
  select * into v_room from public.rooms where id = p_room_id;
  if not found then raise exception 'room_not_found'; end if;
  if v_room.owner_id = auth.uid() then raise exception 'owner_cannot_leave'; end if;

  delete from public.room_members
  where room_id = p_room_id and user_id = auth.uid();

  insert into public.audit_log (actor_id, action, target_id, detail)
  values (auth.uid(), 'leave_room', p_room_id::text, null);
end;
$$;

create or replace function public.dissolve_room(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms;
begin
  select * into v_room from public.rooms where id = p_room_id;
  if not found then raise exception 'room_not_found'; end if;
  if v_room.owner_id <> auth.uid() and not public.is_admin() then
    raise exception 'not_room_owner';
  end if;
  if v_room.kind = 'public' then raise exception 'public_room'; end if;

  insert into public.audit_log (actor_id, action, target_id, detail)
  values (auth.uid(), 'delete_room', p_room_id::text,
    jsonb_build_object('name', v_room.name, 'kind', v_room.kind));

  delete from public.rooms where id = p_room_id;
end;
$$;

create or replace function public.transfer_room_owner(p_room_id uuid, p_username text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms;
  v_target public.profiles;
begin
  select * into v_room from public.rooms where id = p_room_id for update;
  if not found then raise exception 'room_not_found'; end if;
  if v_room.owner_id <> auth.uid() and not public.is_admin() then
    raise exception 'not_room_owner';
  end if;
  if v_room.kind = 'public' then raise exception 'public_room'; end if;

  select * into v_target from public.profiles
  where lower(username) = lower(btrim(coalesce(p_username, '')))
  limit 1;
  if not found then raise exception 'user_not_found'; end if;
  if v_target.id = v_room.owner_id then raise exception 'already_owner'; end if;
  if not exists (
    select 1 from public.room_members
    where room_id = p_room_id and user_id = v_target.id
  ) then
    raise exception 'target_not_member';
  end if;

  update public.room_members
  set role = 'member'
  where room_id = p_room_id and user_id = v_room.owner_id;

  update public.room_members
  set role = 'owner'
  where room_id = p_room_id and user_id = v_target.id;

  update public.rooms set owner_id = v_target.id where id = p_room_id;

  insert into public.audit_log (actor_id, action, target_id, detail)
  values (auth.uid(), 'transfer_owner', p_room_id::text,
    jsonb_build_object('username', v_target.username));

  return v_target.id;
end;
$$;

create or replace function public.admin_set_room_permanent(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms;
begin
  if not public.is_admin() then raise exception 'admin_only'; end if;
  select * into v_room from public.rooms where id = p_room_id;
  if not found then raise exception 'room_not_found'; end if;

  update public.rooms
  set kind = 'permanent', expires_at = null, max_members = 10
  where id = p_room_id;

  insert into public.audit_log (actor_id, action, target_id, detail)
  values (auth.uid(), 'set_permanent', p_room_id::text,
    jsonb_build_object('name', v_room.name));
end;
$$;

create or replace function public.admin_create_room_code(
  p_kind text,
  p_username text,
  p_note text default null
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user public.profiles;
  v_code text;
  v_try integer := 0;
begin
  if not public.is_admin() then raise exception 'admin_only'; end if;
  if p_kind not in ('duration_30d', 'capacity_10') then
    raise exception 'invalid_code_kind';
  end if;

  select * into v_user from public.profiles
  where lower(username) = lower(btrim(coalesce(p_username, '')))
  limit 1;
  if not found then raise exception 'user_not_found'; end if;

  loop
    v_try := v_try + 1;
    v_code := 'SYZ-' ||
      upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4)) || '-' ||
      upper(substr(replace(gen_random_uuid()::text, '-', ''), 5, 4));
    exit when not exists (select 1 from public.room_codes where code = v_code);
    if v_try >= 10 then raise exception 'code_generation_failed'; end if;
  end loop;

  insert into public.room_codes
    (code, kind, assigned_user_id, assigned_username, created_by, note)
  values
    (v_code, p_kind, v_user.id, v_user.username, auth.uid(), p_note);

  insert into public.audit_log (actor_id, action, target_id, detail)
  values (auth.uid(), 'create_room_code', v_code,
    jsonb_build_object('kind', p_kind, 'username', v_user.username));

  return v_code;
end;
$$;

create or replace function public.admin_revoke_room_code(p_code_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'admin_only'; end if;
  update public.room_codes
  set status = 'revoked'
  where id = p_code_id and status = 'unused';
end;
$$;

create or replace function public.cleanup_expired_rooms()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms;
  v_actor uuid;
  v_count integer := 0;
begin
  for v_room in
    select * from public.rooms
    where kind <> 'public'
      and expires_at is not null
      and expires_at <= now()
    for update skip locked
  loop
    v_actor := coalesce(
      v_room.owner_id,
      (select id from public.profiles where role = 'admin' limit 1)
    );
    if v_actor is not null then
      insert into public.audit_log (actor_id, action, target_id, detail)
      values (v_actor, 'auto_delete_room', v_room.id::text,
        jsonb_build_object('name', v_room.name, 'kind', v_room.kind));
    end if;
    delete from public.rooms where id = v_room.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- --------------------------------------------------------------- trigger ----

create or replace function public.enforce_message_limits()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  account_status text;
  account_role text;
  v_room public.rooms;
  minute_count integer;
  day_count integer;
begin
  perform pg_advisory_xact_lock(hashtext(new.user_id::text));

  select status, role into account_status, account_role
  from public.profiles
  where id = new.user_id;

  if account_status is null then raise exception 'profile_missing'; end if;
  if account_role <> 'admin' and account_status <> 'active' then
    raise exception 'account_frozen';
  end if;

  select * into v_room from public.rooms where id = new.room_id;
  if not found then raise exception 'room_not_found'; end if;
  if v_room.kind = 'public' then
    -- public room is always active
    null;
  elsif v_room.expires_at is not null and v_room.expires_at <= now() then
    raise exception 'room_expired';
  end if;

  if v_room.kind <> 'public'
     and account_role <> 'admin'
     and not public.is_room_member(new.room_id) then
    raise exception 'not_room_member';
  end if;

  if account_role <> 'admin' then
    select count(*) into minute_count
    from public.messages
    where user_id = new.user_id
      and created_at > now() - interval '1 minute';

    if minute_count >= 10 then raise exception 'rate_limit_minute'; end if;

    select count(*) into day_count
    from public.messages
    where user_id = new.user_id
      and created_at > now() - interval '24 hours';

    if day_count >= 200 then raise exception 'rate_limit_day'; end if;
  end if;

  return new;
end;
$$;

drop trigger if exists before_message_insert on public.messages;
create trigger before_message_insert
before insert on public.messages
for each row execute procedure public.enforce_message_limits();

-- ------------------------------------------------------------------- RLS ----

alter table public.room_members enable row level security;
alter table public.room_join_requests enable row level security;
alter table public.room_codes enable row level security;

drop policy if exists "rooms read" on public.rooms;
create policy "rooms read"
on public.rooms for select
to authenticated
using (
  (is_public = true or public.is_admin() or public.is_room_member(id))
  and (public.is_admin() or expires_at is null or expires_at > now())
);

drop policy if exists "messages read" on public.messages;
create policy "messages read"
on public.messages for select
to authenticated
using (
  public.is_admin()
  or exists (
    select 1 from public.rooms r
    where r.id = messages.room_id
      and (r.is_public = true or public.is_room_member(r.id))
      and (r.expires_at is null or r.expires_at > now())
  )
);

drop policy if exists "messages insert" on public.messages;
create policy "messages insert"
on public.messages for insert
to authenticated
with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.profiles
    where id = auth.uid() and (status = 'active' or role = 'admin')
  )
  and exists (
    select 1 from public.rooms r
    where r.id = messages.room_id
      and (r.is_public = true or public.is_admin() or public.is_room_member(r.id))
      and (r.expires_at is null or r.expires_at > now())
  )
);

drop policy if exists "messages admin update" on public.messages;
create policy "messages admin update"
on public.messages for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "room members read" on public.room_members;
create policy "room members read"
on public.room_members for select
to authenticated
using (public.is_admin() or public.is_room_member(room_id));

drop policy if exists "room requests read" on public.room_join_requests;
create policy "room requests read"
on public.room_join_requests for select
to authenticated
using (
  public.is_admin()
  or public.is_room_owner(room_id)
  or requested_by = auth.uid()
  or target_user_id = auth.uid()
);

drop policy if exists "room codes admin read" on public.room_codes;
create policy "room codes admin read"
on public.room_codes for select
to authenticated
using (public.is_admin());

-- --------------------------------------------------------------- grants ----

grant usage on schema public to anon, authenticated;
grant select on public.rooms to authenticated;
grant select on public.room_members to authenticated;
grant select on public.room_join_requests to authenticated;
grant select on public.room_codes to authenticated;
grant select, insert, update, delete on public.messages to authenticated;
grant select, insert on public.audit_log to authenticated;

revoke insert, update, delete on public.rooms from authenticated;
revoke insert, update, delete on public.room_members from authenticated;
revoke insert, update, delete on public.room_join_requests from authenticated;
revoke insert, update, delete on public.room_codes from authenticated;

grant execute on function public.check_code_attempt() to authenticated;
grant execute on function public.create_temporary_room(text) to authenticated;
grant execute on function public.create_paid_room(text, text) to authenticated;
grant execute on function public.renew_room(uuid, text) to authenticated;
grant execute on function public.upgrade_room_capacity(uuid, text) to authenticated;
grant execute on function public.add_room_member(uuid, text) to authenticated;
grant execute on function public.request_join(uuid, text) to authenticated;
grant execute on function public.approve_join_request(bigint, boolean) to authenticated;
grant execute on function public.remove_room_member(uuid, uuid) to authenticated;
grant execute on function public.leave_room(uuid) to authenticated;
grant execute on function public.dissolve_room(uuid) to authenticated;
grant execute on function public.transfer_room_owner(uuid, text) to authenticated;
grant execute on function public.admin_set_room_permanent(uuid) to authenticated;
grant execute on function public.admin_create_room_code(text, text, text) to authenticated;
grant execute on function public.admin_revoke_room_code(uuid) to authenticated;
grant execute on function public.cleanup_expired_rooms() to authenticated;

-- -------------------------------------------------------------- realtime ----

do $$
begin
  alter publication supabase_realtime add table public.rooms;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.room_members;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.room_join_requests;
exception when duplicate_object then null;
end $$;

-- ---------------------------------------------------------------- pg_cron ---
-- Optional: if pg_cron is enabled, clean expired rooms every minute.

do $$
begin
  create extension if not exists pg_cron;
exception when others then
  raise notice 'pg_cron not available: %', sqlerrm;
end $$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule(
      'syz-chat-cleanup-expired-rooms',
      '* * * * *',
      'select public.cleanup_expired_rooms();'
    );
  end if;
exception when duplicate_object then null;
when others then
  raise notice 'could not schedule cleanup: %', sqlerrm;
end $$;

-- After running, reload the PostgREST schema cache:
-- select pg_notify('pgrst', 'reload schema');
select pg_notify('pgrst', 'reload schema');


-- ============================================================
-- Reactions (appended for fresh installs)
-- Existing projects can run reactions.sql alone.
-- ============================================================

-- Message reactions for SYZ Chat.
-- Run once in Supabase SQL Editor, then reload the page.

create table if not exists public.message_reactions (
  message_id bigint not null references public.messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null check (emoji in ('👍', '❤️', '😂', '😮')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

create index if not exists message_reactions_message_idx
  on public.message_reactions (message_id);

alter table public.message_reactions enable row level security;

drop policy if exists "reactions read" on public.message_reactions;
create policy "reactions read"
on public.message_reactions for select
to authenticated
using (
  public.is_admin()
  or exists (
    select 1 from public.messages m
    join public.rooms r on r.id = m.room_id
    where m.id = message_id
      and (r.is_public = true or public.is_room_member(r.id))
      and (r.expires_at is null or r.expires_at > now())
  )
);

drop policy if exists "reactions insert" on public.message_reactions;
create policy "reactions insert"
on public.message_reactions for insert
to authenticated
with check (
  user_id = auth.uid()
  and (
    public.is_admin()
    or exists (
      select 1 from public.messages m
      join public.rooms r on r.id = m.room_id
      where m.id = message_id
        and (r.is_public = true or public.is_room_member(r.id))
        and (r.expires_at is null or r.expires_at > now())
    )
  )
);

drop policy if exists "reactions delete" on public.message_reactions;
create policy "reactions delete"
on public.message_reactions for delete
to authenticated
using (user_id = auth.uid() or public.is_admin());

grant select, insert, delete on public.message_reactions to authenticated;

do $$
begin
  alter publication supabase_realtime add table public.message_reactions;
exception when duplicate_object then null;
end $$;

select pg_notify('pgrst', 'reload schema');


-- ============================================================
-- Invite links (appended for fresh installs)
-- Existing projects can run invites.sql alone.
-- ============================================================

-- Private room invite links for SYZ Chat.
-- Run once in Supabase SQL Editor.

create table if not exists public.room_invites (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  token text not null unique,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  max_uses integer not null default 1 check (max_uses between 1 and 20),
  uses integer not null default 0,
  status text not null default 'active' check (status in ('active', 'revoked'))
);

create index if not exists room_invites_room_idx
  on public.room_invites (room_id, status);

alter table public.room_invites enable row level security;

drop policy if exists "room invites owner read" on public.room_invites;
create policy "room invites owner read"
on public.room_invites for select
to authenticated
using (public.is_admin() or public.is_room_owner(room_id));

create or replace function public.create_room_invite(
  p_room_id uuid,
  p_hours integer default 24,
  p_max_uses integer default 1
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room public.rooms;
  v_token text;
begin
  select * into v_room from public.rooms where id = p_room_id;
  if not found then raise exception 'room_not_found'; end if;
  if v_room.kind = 'public' then raise exception 'public_room'; end if;
  if v_room.owner_id <> auth.uid() and not public.is_admin() then
    raise exception 'not_room_owner';
  end if;
  if v_room.expires_at is not null and v_room.expires_at <= now() then
    raise exception 'room_expired';
  end if;

  v_token := replace(gen_random_uuid()::text, '-', '');
  insert into public.room_invites (room_id, token, created_by, expires_at, max_uses)
  values (p_room_id, v_token, auth.uid(),
    now() + make_interval(hours => greatest(1, least(coalesce(p_hours, 24), 168))),
    greatest(1, least(coalesce(p_max_uses, 1), 20)));

  insert into public.audit_log (actor_id, action, target_id, detail)
  values (auth.uid(), 'create_room_invite', p_room_id::text,
    jsonb_build_object('max_uses', p_max_uses));

  return v_token;
end;
$$;

create or replace function public.redeem_room_invite(p_token text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invite public.room_invites;
  v_room public.rooms;
  v_count integer;
begin
  if auth.uid() is null then raise exception 'not_logged_in'; end if;

  select * into v_invite from public.room_invites
  where token = p_token for update;
  if not found then raise exception 'invite_not_found'; end if;
  if v_invite.status <> 'active' then raise exception 'invite_revoked'; end if;
  if v_invite.expires_at <= now() then raise exception 'invite_expired'; end if;
  if v_invite.uses >= v_invite.max_uses then raise exception 'invite_used_up'; end if;

  select * into v_room from public.rooms where id = v_invite.room_id for update;
  if not found then raise exception 'room_not_found'; end if;
  if v_room.expires_at is not null and v_room.expires_at <= now() then
    raise exception 'room_expired';
  end if;

  if exists (
    select 1 from public.room_members
    where room_id = v_invite.room_id and user_id = auth.uid()
  ) then
    return v_invite.room_id;
  end if;

  select count(*) into v_count
  from public.room_members where room_id = v_invite.room_id;
  if v_count >= v_room.max_members then raise exception 'room_full'; end if;

  insert into public.room_members (room_id, user_id, role)
  values (v_invite.room_id, auth.uid(), 'member');

  update public.room_invites
  set uses = uses + 1,
      status = case when uses + 1 >= max_uses then 'revoked' else status end
  where id = v_invite.id;

  insert into public.audit_log (actor_id, action, target_id, detail)
  values (auth.uid(), 'redeem_room_invite', v_invite.room_id::text,
    jsonb_build_object('invite_id', v_invite.id));

  return v_invite.room_id;
end;
$$;

grant execute on function public.create_room_invite(uuid, integer, integer) to authenticated;
grant execute on function public.redeem_room_invite(text) to authenticated;
select pg_notify('pgrst', 'reload schema');


-- ============================================================
-- VIP - Emperor Dragon theme (appended for fresh installs)
-- Existing projects can run emperor_theme.sql alone.
-- ============================================================

-- SYZ Chat: VIP - Emperor Dragon theme unlock.
-- Run once in Supabase SQL Editor after the existing update.

alter table public.profiles
  add column if not exists emperor_theme boolean not null default false;

do $$
declare
  c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.room_codes'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%kind%'
  loop
    execute format('alter table public.room_codes drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.room_codes
  add constraint room_codes_kind_check
  check (kind in ('duration_30d', 'capacity_10', 'theme_emperor'));

create or replace function public.admin_create_room_code(
  p_kind text,
  p_username text,
  p_note text default null
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user public.profiles;
  v_code text;
  v_try integer := 0;
begin
  if not public.is_admin() then raise exception 'admin_only'; end if;
  if p_kind not in ('duration_30d', 'capacity_10', 'theme_emperor') then
    raise exception 'invalid_code_kind';
  end if;

  select * into v_user from public.profiles
  where lower(username) = lower(btrim(coalesce(p_username, '')))
  limit 1;
  if not found then raise exception 'user_not_found'; end if;

  loop
    v_try := v_try + 1;
    v_code := 'SYZ-' ||
      upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4)) || '-' ||
      upper(substr(replace(gen_random_uuid()::text, '-', ''), 5, 4));
    exit when not exists (select 1 from public.room_codes where code = v_code);
    if v_try >= 10 then raise exception 'code_generation_failed'; end if;
  end loop;

  insert into public.room_codes
    (code, kind, assigned_user_id, assigned_username, created_by, note)
  values
    (v_code, p_kind, v_user.id, v_user.username, auth.uid(), p_note);

  insert into public.audit_log (actor_id, action, target_id, detail)
  values (auth.uid(), 'create_room_code', v_code,
    jsonb_build_object('kind', p_kind, 'username', v_user.username));

  return v_code;
end;
$$;

create or replace function public.redeem_emperor_theme(p_code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code public.room_codes;
begin
  if auth.uid() is null then raise exception 'not_logged_in'; end if;

  select * into v_code
  from public.room_codes
  where code = upper(btrim(coalesce(p_code, '')))
  for update;

  if not found then raise exception 'code_not_found'; end if;
  if v_code.status <> 'unused' then raise exception 'code_used'; end if;
  if v_code.expires_at <= now() then raise exception 'code_expired'; end if;
  if v_code.assigned_user_id <> auth.uid() then raise exception 'code_not_yours'; end if;
  if v_code.kind <> 'theme_emperor' then raise exception 'wrong_code_type'; end if;

  update public.profiles
  set emperor_theme = true
  where id = auth.uid();

  update public.room_codes
  set status = 'used', used_by = auth.uid(), used_at = now()
  where id = v_code.id;

  insert into public.audit_log (actor_id, action, target_id, detail)
  values (auth.uid(), 'unlock_emperor_theme', v_code.code, null);

  return true;
end;
$$;

grant execute on function public.redeem_emperor_theme(text) to authenticated;
grant execute on function public.admin_create_room_code(text, text, text) to authenticated;
select pg_notify('pgrst', 'reload schema');
