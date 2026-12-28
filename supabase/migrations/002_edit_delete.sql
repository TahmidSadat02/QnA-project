-- Migration: 002_edit_delete.sql
-- Adds edited_at timestamps to questions and answers.
-- Run this in the Supabase SQL Editor.
--
-- Note: answers.question_id already references public.questions(id)
-- with ON DELETE CASCADE in schema.sql, so deleting a question
-- automatically deletes all of its answers.

alter table public.questions
  add column if not exists edited_at timestamptz;

alter table public.answers
  add column if not exists edited_at timestamptz;
