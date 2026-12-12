-- Open-registration migration for an existing SYZ Chat project.
-- Run once in Supabase SQL Editor if you already ran the earlier schema
-- that defaulted new profiles to 'frozen'.

alter table public.profiles
  alter column status set default 'active';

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

-- If you already have test accounts stuck as frozen, unfreeze them:
-- update public.profiles set status = 'active' where status = 'frozen';
