-- SYZ Chat: change ordinary user rate limit to 200 messages / 3 hours
-- Run once in Supabase SQL Editor.

begin;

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
  window_count integer;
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

    select count(*) into window_count
    from public.messages
    where user_id = new.user_id
      and created_at > now() - interval '3 hours';

    if window_count >= 200 then raise exception 'rate_limit_day'; end if;
  end if;

  return new;
end;
$$;

drop trigger if exists before_message_insert on public.messages;
create trigger before_message_insert
before insert on public.messages
for each row execute procedure public.enforce_message_limits();

select pg_notify('pgrst', 'reload schema');

commit;
