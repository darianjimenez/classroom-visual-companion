-- Teacher accounts: each teacher's saved lessons, word pictures, settings and a list of the classes they taught.
-- What is said in class is never stored here: a Just talk only becomes a lesson if the teacher saves it.
--
-- Row level security does the guarding: the site talks to the database directly with the publishable key, and every row
-- carries its teacher's user id, so a signed-in teacher can only ever read or change their own rows, and signed-out
-- visitors can't read or change anything. Deleting a teacher's sign-in deletes all of their rows with it.

-- ---------- saved lessons: the lesson as the app keeps it (id, title, subject, text, plan) ----------
create table public.lessons (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 100),
  lesson jsonb not null check (pg_column_size(lesson) < 256 * 1024),
  saved_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- ---------- settings and word pictures: one row per teacher ----------
create table public.settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  prefs jsonb not null default '{}'::jsonb check (pg_column_size(prefs) < 16 * 1024),
  words jsonb not null default '{}'::jsonb check (pg_column_size(words) < 256 * 1024),
  updated_at timestamptz not null default now()
);

-- ---------- history: a lesson played, stepped through or read aloud, or a Just talk (how many pictures, not what was said) ----------
create table public.history (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 100),
  at timestamptz not null,
  kind text not null check (kind in ('lesson', 'talk')),
  lesson_id text check (char_length(lesson_id) <= 100),
  title text not null check (char_length(title) <= 300),
  scenes integer not null default 0 check (scenes >= 0),
  primary key (user_id, id)
);
create index history_by_time on public.history (user_id, at desc);

-- ---------- each teacher sees and changes only their own rows ----------
alter table public.lessons enable row level security;
alter table public.settings enable row level security;
alter table public.history enable row level security;

create policy "Teachers manage their own lessons" on public.lessons
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Teachers manage their own settings" on public.settings
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Teachers manage their own history" on public.history
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.lessons, public.settings, public.history from anon;
grant select, insert, update, delete on public.lessons, public.settings, public.history to authenticated;

-- ---------- "Delete my account": removes the teacher's sign-in, and with it every row above ----------
create function public.delete_my_account() returns void
  language sql security definer set search_path = ''
as $$
  delete from auth.users where id = (select auth.uid());
$$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
