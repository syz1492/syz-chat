-- SYZ Chat: announcement system
-- Run once in Supabase SQL Editor.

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

select pg_notify('pgrst', 'reload schema');
