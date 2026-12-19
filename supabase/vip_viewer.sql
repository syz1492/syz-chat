-- SYZ Chat: VIP - Viewer (30-day full history access)
-- Run once in Supabase SQL Editor.

begin;

alter table public.profiles
  add column if not exists vip_viewer_until timestamptz;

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
  check (kind in ('duration_30d', 'capacity_10', 'theme_emperor', 'vip_viewer_30d'));

create or replace function public.is_vip_viewer()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and vip_viewer_until is not null
      and vip_viewer_until > now()
  );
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
  if p_kind not in ('duration_30d', 'capacity_10', 'theme_emperor', 'vip_viewer_30d') then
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

create or replace function public.redeem_vip_viewer(p_code text)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code public.room_codes;
  v_current timestamptz;
  v_until timestamptz;
begin
  if auth.uid() is null then raise exception 'not_logged_in'; end if;
  perform public.check_code_attempt();

  select * into v_code
  from public.room_codes
  where code = upper(btrim(coalesce(p_code, '')))
  for update;

  if not found then raise exception 'code_not_found'; end if;
  if v_code.status <> 'unused' then raise exception 'code_used'; end if;
  if v_code.expires_at <= now() then raise exception 'code_expired'; end if;
  if v_code.assigned_user_id <> auth.uid() then raise exception 'code_not_yours'; end if;
  if v_code.kind <> 'vip_viewer_30d' then raise exception 'wrong_code_type'; end if;

  select vip_viewer_until into v_current
  from public.profiles
  where id = auth.uid();

  v_until := greatest(coalesce(v_current, now()), now())
    + make_interval(days => coalesce(v_code.duration_days, 30));

  update public.profiles
  set vip_viewer_until = v_until
  where id = auth.uid();

  update public.room_codes
  set status = 'used', used_by = auth.uid(), used_at = now()
  where id = v_code.id;

  insert into public.audit_log (actor_id, action, target_id, detail)
  values (auth.uid(), 'unlock_vip_viewer', v_code.code,
    jsonb_build_object('until', v_until));

  return v_until;
end;
$$;

create or replace function public.can_view_history_message(
  p_room_id uuid,
  p_created_at timestamptz,
  p_message_id bigint
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    exists (
      select 1
      from public.rooms r
      where r.id = p_room_id
        and (r.is_public = true or public.is_room_member(r.id))
        and (r.expires_at is null or r.expires_at > now())
    )
    and (
      public.is_vip_viewer()
      or (
        select count(*)
        from public.messages m
        where m.room_id = p_room_id
          and (
            m.created_at > p_created_at
            or (m.created_at = p_created_at and m.id > p_message_id)
          )
      ) < 100
    );
$$;

drop policy if exists "messages read" on public.messages;
create policy "messages read"
on public.messages for select
to authenticated
using (
  public.is_admin()
  or public.can_view_history_message(room_id, created_at, id)
);

create index if not exists messages_room_created_id_idx
  on public.messages (room_id, created_at desc, id desc);

grant execute on function public.is_vip_viewer() to authenticated;
grant execute on function public.redeem_vip_viewer(text) to authenticated;
grant execute on function public.can_view_history_message(uuid, timestamptz, bigint) to authenticated;
grant execute on function public.admin_create_room_code(text, text, text) to authenticated;

select pg_notify('pgrst', 'reload schema');

commit;
