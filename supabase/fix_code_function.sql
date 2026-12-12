-- Fix for Supabase projects where pgcrypto lives in the extensions schema:
-- "function gen_random_bytes(integer) does not exist"
-- Run this once in SQL Editor, then retry generating a code.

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

grant execute on function public.admin_create_room_code(text, text, text) to authenticated;
select pg_notify('pgrst', 'reload schema');
