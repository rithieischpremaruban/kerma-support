-- Issue log per operator, game and type (Insights > Issues). Seeded with 60 days of #kerma-alea-tech, classified by hand on 7 Dec 2026.
create table if not exists support_issues (
  id bigint generated always as identity primary key,
  operator_key text not null, reported_on date not null, game text not null, issue_type text not null,
  rounds int not null default 0, source text not null, source_url text, case_id bigint, note text,
  created_at timestamptz not null default now());
create index if not exists support_issues_op_day on support_issues(operator_key, reported_on);
create table if not exists support_defects (
  id bigint generated always as identity primary key,
  operator_key text, game text not null, found_on date not null, fixed_on date, summary text not null, impact text,
  source_url text, created_at timestamptz not null default now());
alter table support_issues enable row level security;
alter table support_defects enable row level security;
alter table support_channel_cases add column if not exists game text, add column if not exists issue_type text;
-- seed rows: see /home/claude/work/seed.sql equivalent, applied via migration support_issues_and_defects
