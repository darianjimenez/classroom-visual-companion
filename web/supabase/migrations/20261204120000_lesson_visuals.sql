-- The teacher's own visuals: pictures they add to their lessons (photos, diagrams, slides). The lesson itself (in lessons)
-- lists them with their names and says which sentence shows each; this table keeps the files.
--
-- They are rows like everything else, so the same row level security keeps each teacher's visuals to themselves, and
-- deleting a teacher's sign-in deletes their visuals with it. The app shrinks each picture before sending it (at most
-- 1600 pixels across, usually 100–400 KB), and keeps a copy in the browser, so a file is fetched once per computer.

create table public.visuals (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 100),
  type text not null check (type in ('image/webp', 'image/jpeg', 'image/png')),
  -- the file, base64: up to about 1.5 MB of picture
  data text not null check (char_length(data) <= 2000000),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.visuals enable row level security;

create policy "Teachers manage their own visuals" on public.visuals
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.visuals from anon;
grant select, insert, update, delete on public.visuals to authenticated;
