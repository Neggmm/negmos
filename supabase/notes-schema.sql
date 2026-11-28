-- ============================================================
-- NEGM OS — Notes schema (Milestone 2.3)
-- ============================================================
--
-- Run this once in:
--   Supabase Dashboard → SQL Editor → New query → Paste → Run
--
-- Creates the notes table + RLS policies + indexes + trigger.
-- Also seeds 5 sample notes for testing.
--
-- WARNING: Running the seed multiple times will create duplicates.
-- To re-seed, first delete notes via Table Editor, then re-run.
-- ============================================================

-- ============================================================
-- 1. NOTES table
-- ============================================================
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text,
  content text not null default '',
  tags text[] not null default '{}',
  color text not null default 'default' check (color in ('default', 'emerald', 'blue', 'purple', 'orange', 'amber', 'red')),
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists notes_user_id_idx on public.notes(user_id);
create index if not exists notes_user_pinned_idx on public.notes(user_id, pinned);
create index if not exists notes_user_created_idx on public.notes(user_id, created_at desc);

-- ============================================================
-- 2. UPDATED_AT trigger (uses existing handle_updated_at function
--    from schema.sql, but with a notes-specific trigger)
-- ============================================================
drop trigger if exists notes_updated_at on public.notes;
create trigger notes_updated_at before update on public.notes
  for each row execute function public.handle_updated_at();

-- ============================================================
-- 3. Enable RLS
-- ============================================================
alter table public.notes enable row level security;

-- ============================================================
-- 4. RLS policies — full CRUD by owner
-- ============================================================
drop policy if exists "Notes viewable by owner" on public.notes;
create policy "Notes viewable by owner" on public.notes
  for select using (auth.uid() = user_id);

drop policy if exists "Notes insertable by owner" on public.notes;
create policy "Notes insertable by owner" on public.notes
  for insert with check (auth.uid() = user_id);

drop policy if exists "Notes updatable by owner" on public.notes;
create policy "Notes updatable by owner" on public.notes
  for update using (auth.uid() = user_id);

drop policy if exists "Notes deletable by owner" on public.notes;
create policy "Notes deletable by owner" on public.notes
  for delete using (auth.uid() = user_id);

-- ============================================================
-- 5. Seed data (5 sample notes)
-- ============================================================
insert into public.notes (user_id, title, content, tags, color, pinned)
select u.id, s.title, s.content, s.tags, s.color, s.pinned
from (
  select 'Project ideas' as title,
         '## NEGM OS roadmap

- Partners module
- Telegram bot
- Morning briefings
- Voice commands' as content,
         array['ideas', 'roadmap']::text[] as tags,
         'emerald' as color,
         true as pinned
  union all select 'Meeting notes — Dr. Ahmed',
         'Discussed cardiology rotation schedule. Need to submit case report by end of week.',
         array['medical', 'meetings']::text[],
         'blue',
         false
  union all select 'Books to read',
         '1. Thinking, Fast and Slow
2. The Pragmatic Programmer
3. Atomic Habits
4. Deep Work',
         array['personal', 'books']::text[],
         'purple',
         false
  union all select 'Quick reminder',
         'Call insurance provider about policy renewal before end of month.',
         array['reminder']::text[],
         'amber',
         false
  union all select 'Gym schedule',
         'Mon: Push
Wed: Pull
Fri: Legs
Sun: Cardio + abs',
         array['personal', 'fitness']::text[],
         'orange',
         false
) s
cross join auth.users u
where u.email = 'negm1565@gmail.com';

-- ============================================================
-- Verify
-- ============================================================
select 'notes' as table_name, count(*) as rows
from public.notes n, auth.users u
where n.user_id = u.id and u.email = 'negm1565@gmail.com';
