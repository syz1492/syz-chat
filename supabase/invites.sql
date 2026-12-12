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
