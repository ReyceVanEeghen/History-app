-- History Lane: one row per account holding what that person has saved, finished and read.
-- Run this in the Supabase SQL editor. It is safe to run again.

create table if not exists public.progress (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  saved      text[] not null default '{}',   -- topic ids the person saved
  done       text[] not null default '{}',   -- topic ids read to the last card (badges)
  seen       jsonb  not null default '{}',   -- topic id -> { "n": cards read, "at": time in ms }
  updated_at timestamptz not null default now()
);

-- The profile: { "name": …, "pic": …, "eras": […], "themes": […] }
alter table public.progress add column if not exists profile jsonb not null default '{}';

alter table public.progress enable row level security;

-- Only signed-in people touch this table; a visitor who is not signed in gets nothing.
revoke all on public.progress from public, anon;
grant select, insert, update, delete on public.progress to authenticated;

-- A row can only grow so far, so nobody can use it as free storage.
alter table public.progress drop constraint if exists progress_size;
alter table public.progress add constraint progress_size
  check (cardinality(saved) <= 5000 and cardinality(done) <= 5000 and pg_column_size(seen) <= 400000
         and pg_column_size(saved) <= 400000 and pg_column_size(done) <= 400000
         and pg_column_size(profile) <= 8000);

-- Each person can read and write their own row, and nobody else's.
drop policy if exists "read own progress" on public.progress;
create policy "read own progress"   on public.progress for select using (auth.uid() = user_id);
drop policy if exists "insert own progress" on public.progress;
create policy "insert own progress" on public.progress for insert with check (auth.uid() = user_id);
drop policy if exists "update own progress" on public.progress;
create policy "update own progress" on public.progress for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "delete own progress" on public.progress;
create policy "delete own progress" on public.progress for delete using (auth.uid() = user_id);

-- Lets a signed-in person delete their own account from inside the app (Apple requires this).
-- Deleting the account also deletes their progress row, through the "on delete cascade" above.
create or replace function public.delete_my_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
