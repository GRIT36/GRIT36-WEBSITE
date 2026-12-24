-- Run once in Supabase SQL Editor after the V1.090 arcade setup.
begin;
alter table public.arcade_scores
  add column if not exists moves integer
  check (moves is null or (game = '2048' and moves >= 0 and moves <= 10000000));
commit;
