-- SYZ Chat: image messages
-- Run once in Supabase SQL Editor.

begin;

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

-- Private bucket: images are only readable through short-lived signed URLs.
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
