create extension if not exists pgcrypto;

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  leader_name text not null,
  leader_email text not null,
  members jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  member_name text not null,
  role text not null,
  title text not null,
  assignment_date date not null,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.mail_queue (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  to_name text not null,
  to_email text not null,
  subject text not null,
  team_name text,
  member_name text,
  assignment_date text,
  task text,
  body text not null,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

alter table public.teams enable row level security;
alter table public.assignments enable row level security;
alter table public.mail_queue enable row level security;

drop policy if exists "Users can manage their teams" on public.teams;
create policy "Users can manage their teams"
on public.teams
for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "Users can manage their assignments" on public.assignments;
create policy "Users can manage their assignments"
on public.assignments
for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "Users can manage their mail queue" on public.mail_queue;
create policy "Users can manage their mail queue"
on public.mail_queue
for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
