-- SYZ Chat: force-delete messages older than 60 days (including VIP - Viewer)
-- Run after vip_viewer.sql, or simply rerun the latest update_2026-12.sql.

begin;

alter table public.messages
  add column if not exists image_path text;

create table if not exists public.old_image_cleanup (
  id bigint generated always as identity primary key,
  image_path text not null unique,
  created_at timestamptz not null default now()
);

alter table public.old_image_cleanup enable row level security;

create or replace function public.cleanup_old_messages()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  insert into public.old_image_cleanup (image_path)
  select distinct image_path
  from public.messages
  where created_at < now() - interval '60 days'
    and image_path is not null
    and image_path <> ''
  on conflict (image_path) do nothing;

  delete from public.messages
  where created_at < now() - interval '60 days';
  get diagnostics v_count = row_count;

  return v_count;
end;
$$;

create or replace function public.get_pending_cleanup_images()
returns table(image_path text)
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
    select q.image_path
    from public.old_image_cleanup q
    order by q.id asc;
end;
$$;

create or replace function public.ack_cleanup_images(p_paths text[])
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  delete from public.old_image_cleanup
  where image_path = any(coalesce(p_paths, array[]::text[]));
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create or replace function public.is_queued_cleanup_image(p_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.old_image_cleanup
    where image_path = p_name
  );
$$;

drop policy if exists "messages read" on public.messages;
create policy "messages read"
on public.messages for select
to authenticated
using (
  messages.created_at > now() - interval '60 days'
  and (
    public.is_admin()
    or public.can_view_history_message(room_id, created_at, id)
  )
);

drop policy if exists "syz chat images retention cleanup" on storage.objects;
create policy "syz chat images retention cleanup"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'chat-images'
  and public.is_queued_cleanup_image(name)
);

grant execute on function public.cleanup_old_messages() to authenticated;
grant execute on function public.get_pending_cleanup_images() to authenticated;
grant execute on function public.ack_cleanup_images(text[]) to authenticated;
grant execute on function public.is_queued_cleanup_image(text) to authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule(
      'syz-chat-cleanup-old-messages',
      '17 3 * * *',
      'select public.cleanup_old_messages();'
    );
  end if;
exception when duplicate_object then null;
when others then
  raise notice 'could not schedule old-message cleanup: %', sqlerrm;
end $$;

select pg_notify('pgrst', 'reload schema');

commit;
