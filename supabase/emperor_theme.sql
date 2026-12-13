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
  perform public.check_code_attempt();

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
