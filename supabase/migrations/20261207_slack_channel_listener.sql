alter table support_operators add column if not exists slack_channels text[] not null default '{}';
create table if not exists support_channel_cases (
  id bigint generated always as identity primary key,
  channel text not null, ts text not null, operator_key text not null,
  asker_team text, question text not null, round_ids text[] not null default '{}',
  draft text, permalink text, answers jsonb not null default '[]',
  created_at timestamptz not null default now(), answered_at timestamptz,
  unique (channel, ts));
create table if not exists support_eval_cases (
  id bigint generated always as identity primary key,
  source text not null, operator_key text, question text not null,
  reference text, expect jsonb not null default '{}', source_url text,
  active boolean not null default true, created_at timestamptz not null default now());
alter table support_channel_cases enable row level security;
alter table support_eval_cases enable row level security;
update support_operators set slack_channels = '{C0AGUNPCABZ}' where key = 'alea';
