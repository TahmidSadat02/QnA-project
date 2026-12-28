-- Enigma QnA MVP Database Schema (Supabase / PostgreSQL)
-- Run this entire script in the Supabase SQL Editor for a fresh project.
--
-- Security model:
-- - Row Level Security (RLS) is enabled on every table.
-- - Direct access from `anon` and `authenticated` roles is revoked with no
--   permissive policies (deny-by-default).
-- - All reads and writes go through Next.js server API routes using the
--   server-only Supabase secret / service_role key.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  text text not null check (char_length(btrim(text)) between 1 and 280),
  asker_hash text not null check (asker_hash ~ '^[0-9a-f]{64}$'),
  answers_private boolean not null default false,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions(id) on delete cascade,
  text text not null check (char_length(btrim(text)) between 1 and 500),
  answerer_hash text not null check (answerer_hash ~ '^[0-9a-f]{64}$'),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('question', 'answer')),
  target_id uuid not null,
  reporter_hash text not null check (reporter_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  constraint reports_unique_target_reporter unique (target_type, target_id, reporter_hash)
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

-- Public newest-first feed (excludes hidden rows).
create index if not exists questions_feed_idx
  on public.questions (created_at desc, id desc)
  where hidden = false;

-- Per-token hourly rate limit (includes hidden rows so spam still counts).
create index if not exists questions_asker_created_idx
  on public.questions (asker_hash, created_at desc);

-- Visible answers for a question in chronological order.
create index if not exists answers_question_visible_idx
  on public.answers (question_id, created_at asc)
  where hidden = false;

-- Per-token hourly rate limit (includes hidden rows so spam still counts).
create index if not exists answers_answerer_created_idx
  on public.answers (answerer_hash, created_at desc);

-- Report count checks and future moderation lookups.
create index if not exists reports_target_idx
  on public.reports (target_type, target_id);

-- ---------------------------------------------------------------------------
-- Auto-hide trigger (3+ distinct reporter hashes)
-- ---------------------------------------------------------------------------

create or replace function public.auto_hide_reported_content()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  distinct_reporters integer;
begin
  select count(distinct r.reporter_hash)::integer
    into distinct_reporters
    from public.reports r
   where r.target_type = new.target_type
     and r.target_id = new.target_id;

  if distinct_reporters >= 3 then
    if new.target_type = 'question' then
      update public.questions
         set hidden = true
       where id = new.target_id
         and hidden = false;
    elsif new.target_type = 'answer' then
      update public.answers
         set hidden = true
       where id = new.target_id
         and hidden = false;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists reports_auto_hide_trigger on public.reports;

create trigger reports_auto_hide_trigger
  after insert on public.reports
  for each row
  execute function public.auto_hide_reported_content();

-- ---------------------------------------------------------------------------
-- Aggregated visible answer counts (avoids N+1 queries and PostgREST row caps)
-- ---------------------------------------------------------------------------

create or replace function public.get_visible_answer_counts(p_question_ids uuid[])
returns table (question_id uuid, answer_count integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select a.question_id, count(*)::integer as answer_count
    from public.answers a
   where a.hidden = false
     and a.question_id = any(p_question_ids)
   group by a.question_id;
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security & role restrictions
-- ---------------------------------------------------------------------------

alter table public.questions enable row level security;
alter table public.answers enable row level security;
alter table public.reports enable row level security;

-- Revoke all direct Data API privileges from client-facing roles.
revoke all on table public.questions, public.answers, public.reports from anon, authenticated;
revoke all on function public.auto_hide_reported_content() from public, anon, authenticated;
revoke all on function public.get_visible_answer_counts(uuid[]) from public, anon, authenticated;

-- Explicitly ensure the server-side service_role can operate through API routes.
grant all on table public.questions, public.answers, public.reports to service_role;
grant execute on function public.auto_hide_reported_content() to service_role;
grant execute on function public.get_visible_answer_counts(uuid[]) to service_role;
