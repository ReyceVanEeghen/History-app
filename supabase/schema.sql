-- History Lane: one row per account holding what that person has saved, finished and read.
-- Run this once in the Supabase SQL editor.

create table if not exists public.progress (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  saved      text[] not null default '{}',   -- topic ids the person saved
  done       text[] not null default '{}',   -- topic ids read to the last card (badges)
  seen       jsonb  not null default '{}',   -- topic id -> { "n": cards read, "at": time in ms }
  updated_at timestamptz not null default now()
);

alter table public.progress enable row level security;

-- Each person can read and write their own row, and nobody else's.
create policy "read own progress"   on public.progress for select using (auth.uid() = user_id);
create policy "insert own progress" on public.progress for insert with check (auth.uid() = user_id);
create policy "update own progress" on public.progress for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "delete own progress" on public.progress for delete using (auth.uid() = user_id);
