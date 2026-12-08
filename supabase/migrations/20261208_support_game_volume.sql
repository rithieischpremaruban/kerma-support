-- Play volume per game from Kerma's ClickHouse (rounds and players), for reports per 1,000 players on the Issues page.
-- Filled from ClickHouse kermadb.bets_v2 (currency ALEA_SC and ALEA_GC, windows of 30, 60 and 90 days).
create table if not exists support_game_volume (
  operator_key text not null,
  game_slug text not null,
  game text,
  days int not null,
  rounds bigint not null,
  players bigint not null,
  data_until timestamptz not null,
  source text not null default 'clickhouse',
  fetched_at timestamptz not null default now(),
  primary key (operator_key, game_slug, days)
);
alter table support_game_volume enable row level security;
