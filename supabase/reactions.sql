-- Message reactions for SYZ Chat.
-- Run once in Supabase SQL Editor, then reload the page.

create table if not exists public.message_reactions (
  message_id bigint not null references public.messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null check (emoji in ('👍', '❤️', '😂', '😮')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

create index if not exists message_reactions_message_idx
  on public.message_reactions (message_id);

alter table public.message_reactions enable row level security;

drop policy if exists "reactions read" on public.message_reactions;
create policy "reactions read"
on public.message_reactions for select
to authenticated
using (
  public.is_admin()
  or exists (
    select 1 from public.messages m
    join public.rooms r on r.id = m.room_id
    where m.id = message_id
      and (r.is_public = true or public.is_room_member(r.id))
      and (r.expires_at is null or r.expires_at > now())
  )
);

drop policy if exists "reactions insert" on public.message_reactions;
create policy "reactions insert"
on public.message_reactions for insert
to authenticated
with check (
  user_id = auth.uid()
  and (
    public.is_admin()
    or exists (
      select 1 from public.messages m
      join public.rooms r on r.id = m.room_id
      where m.id = message_id
        and (r.is_public = true or public.is_room_member(r.id))
        and (r.expires_at is null or r.expires_at > now())
    )
  )
);

drop policy if exists "reactions delete" on public.message_reactions;
create policy "reactions delete"
on public.message_reactions for delete
to authenticated
using (user_id = auth.uid() or public.is_admin());

grant select, insert, delete on public.message_reactions to authenticated;

do $$
begin
  alter publication supabase_realtime add table public.message_reactions;
exception when duplicate_object then null;
end $$;

select pg_notify('pgrst', 'reload schema');
