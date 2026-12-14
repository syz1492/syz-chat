-- SYZ Chat: December 2026 update
-- Run this once in Supabase SQL Editor after the existing schema.
-- It is safe to run more than once.

begin;

-- 1. Timed account freezes -------------------------------------------------
alter table public.profiles
  add column if not exists frozen_until timestamptz;

-- 2. Room capacity: permanent/public rooms can be unlimited -----------------
do $$
declare
  c record;
begin
  for c in
    select conname
    from pg_constraint
    where conrelid = 'public.rooms'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%max_members%'
  loop
    execute format('alter table public.rooms drop constraint %I', c.conname);
  end loop;
end $$;

alter table public.rooms
  add constraint rooms_max_members_check
  check (max_members between 2 and 1000000);

update public.rooms
set max_members = 1000000
where kind = 'permanent' or is_public = true;

-- 3. Admin-created rooms are permanent and unlimited -----------------------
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
  values (
    v_name,
    false,
    v_kind,
    auth.uid(),
    v_expires,
    case when v_kind = 'permanent' then 1000000 else 5 end
  )
  returning id into v_room_id;

  insert into public.room_members (room_id, user_id, role)
  values (v_room_id, auth.uid(), 'owner');

  insert into public.audit_log (actor_id, action, target_id, detail)
  values (auth.uid(), 'create_room', v_room_id::text,
    jsonb_build_object('name', v_name, 'kind', v_kind));

  return v_room_id;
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
  set kind = 'permanent', expires_at = null, max_members = 1000000
  where id = p_room_id;

  insert into public.audit_log (actor_id, action, target_id, detail)
  values (auth.uid(), 'set_permanent', p_room_id::text,
    jsonb_build_object('name', v_room.name));
end;
$$;

-- 4. Renewal edge case: never turn a missing expiry into a permanent room --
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
    v_new_expires := coalesce(v_room.expires_at, now())
      + make_interval(days => v_code.duration_days);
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

-- 5. Account freeze cleanup ------------------------------------------------
create or replace function public.cleanup_expired_freezes()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  update public.profiles
  set status = 'active', frozen_until = null
  where status = 'frozen'
    and frozen_until is not null
    and frozen_until <= now();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- 6. Message trigger understands timed freezes -----------------------------
create or replace function public.enforce_message_limits()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  account_status text;
  account_role text;
  account_frozen_until timestamptz;
  v_room public.rooms;
  minute_count integer;
  day_count integer;
begin
  perform pg_advisory_xact_lock(hashtext(new.user_id::text));

  select status, role, frozen_until
    into account_status, account_role, account_frozen_until
  from public.profiles
  where id = new.user_id;

  if account_status is null then raise exception 'profile_missing'; end if;
  if account_role <> 'admin'
     and account_status <> 'active'
     and not (
       account_status = 'frozen'
       and account_frozen_until is not null
       and account_frozen_until <= now()
     ) then
    raise exception 'account_frozen';
  end if;

  select * into v_room from public.rooms where id = new.room_id;
  if not found then raise exception 'room_not_found'; end if;
  if v_room.kind = 'public' then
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

-- 7. Message insert RLS also accepts expired timed freezes -----------------
drop policy if exists "messages insert" on public.messages;
create policy "messages insert"
on public.messages for insert
to authenticated
with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.profiles
    where id = auth.uid()
      and (
        role = 'admin'
        or status = 'active'
        or (status = 'frozen' and frozen_until is not null and frozen_until <= now())
      )
  )
  and exists (
    select 1 from public.rooms r
    where r.id = messages.room_id
      and (r.is_public = true or public.is_admin() or public.is_room_member(r.id))
      and (r.expires_at is null or r.expires_at > now())
  )
);

create or replace function public.my_room_codes()
returns table(code text, kind text, expires_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select rc.code, rc.kind, rc.expires_at
  from public.room_codes rc
  where rc.assigned_user_id = auth.uid()
    and rc.status = 'unused'
    and rc.expires_at > now()
  order by rc.expires_at asc;
$$;

grant execute on function public.cleanup_expired_freezes() to authenticated;
grant execute on function public.my_room_codes() to authenticated;

-- 8. Announcement -----------------------------------------------------------
create table if not exists public.announcements (
  id integer primary key check (id = 1),
  title text not null default '公告'
    check (char_length(title) between 1 and 80),
  content text not null default ''
    check (char_length(content) <= 5000),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id) on delete set null
);

alter table public.announcements enable row level security;

drop policy if exists "announcements read" on public.announcements;
create policy "announcements read"
on public.announcements for select
to authenticated
using (true);

drop policy if exists "announcements admin insert" on public.announcements;
create policy "announcements admin insert"
on public.announcements for insert
to authenticated
with check (public.is_admin() and updated_by = auth.uid());

drop policy if exists "announcements admin update" on public.announcements;
create policy "announcements admin update"
on public.announcements for update
to authenticated
using (public.is_admin())
with check (public.is_admin() and updated_by = auth.uid());

grant select, insert, update on public.announcements to authenticated;

insert into public.announcements (id, title, content)
values (1, '公告', '')
on conflict (id) do nothing;

-- 9. Image messages ---------------------------------------------------------
alter table public.messages
  add column if not exists image_path text;

create or replace function public.enforce_message_image_path()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.image_path is not null
     and new.image_path <> ''
     and split_part(new.image_path, '/', 1) <> auth.uid()::text then
    raise exception 'invalid_image_path';
  end if;
  return new;
end;
$$;

drop trigger if exists before_message_image_check on public.messages;
create trigger before_message_image_check
before insert on public.messages
for each row execute procedure public.enforce_message_image_path();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'chat-images',
  'chat-images',
  false,
  2097152,
  array['image/jpeg', 'image/png', 'image/gif', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "syz chat images upload" on storage.objects;
create policy "syz chat images upload"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'chat-images'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "syz chat images read" on storage.objects;
create policy "syz chat images read"
on storage.objects for select
to authenticated
using (bucket_id = 'chat-images');

drop policy if exists "syz chat images delete" on storage.objects;
create policy "syz chat images delete"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'chat-images'
  and (
    (storage.foldername(name))[1] = auth.uid()::text
    or public.is_admin()
  )
);

select pg_notify('pgrst', 'reload schema');

commit;
