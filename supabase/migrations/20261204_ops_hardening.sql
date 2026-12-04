-- Example questions per operator, delivery and SLA tracking, ask rate limit, SLA cron.
create extension if not exists pg_cron;
create extension if not exists pg_net;

alter table public.support_operators add column if not exists examples jsonb not null default '[]'::jsonb;
alter table public.support_tickets add column if not exists sla_alerted_at timestamptz;
alter table public.support_tickets add column if not exists delivered_at timestamptz;

create table if not exists public.support_ask_log (
  id bigserial primary key,
  email text not null,
  operator_key text not null,
  at timestamptz not null default now()
);
create index if not exists support_ask_log_at on public.support_ask_log (at);
alter table public.support_ask_log enable row level security;

insert into public.support_settings (key, value) values
  ('deliver_mode', 'off'),
  ('cron_key', encode(extensions.gen_random_bytes(24), 'hex'))
on conflict (key) do nothing;

update public.support_operators set examples = case key
  when 'alea' then '[["Loss, nothing owed","Player says round 04671bc4-4ad3-43ac-b7ec-bae63adbeedd was not paid"],["Win refused","Player says round c99dbc3e-1127-4966-aa87-1d1cdc1b1f64 was not paid"],["Bet timed out","Round cfeef0d0-1338-41d7-86ed-fd7f405bda42 failed, was the player charged?"],["Someone else''s round","Please check round 15c11221-a467-48d7-8386-f9f4c1b70c71"],["No round ID","A player says his win did not arrive"]]'::jsonb
  when 'ayg' then '[["Pregunta RTP","¿Cuál es el RTP del blackjack de Kerma?"],["Paid correctly","Player says round 67827915-1cb5-4118-ba66-78d24fb7e95a was not paid"],["Refused after 24h","Player says round 6504a34c-7c42-4013-925d-79022b0e6fab was not paid"]]'::jsonb
  when 'trivelta' then '[["Wallet incident","Player says round cd8d09a8-9e81-4bfd-a1a0-fe11282986d0 was not paid"],["Big win refused","Player says round 15c11221-a467-48d7-8386-f9f4c1b70c71 was not paid"]]'::jsonb
  when 'gogoroyal' then '[["5,050x win refused","Player says round 42112735-1a37-4969-a404-38731fbb35de was not paid"],["Question in Spanish","¿Qué juegos de Kerma tienen compra de bono?"]]'::jsonb
  else examples end
where examples = '[]'::jsonb;

-- SLA check every 5 minutes; the function checks x-cron-key against support_settings.cron_key.
select cron.schedule('support-sla-tick', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://iuaugijqqnzfsrjebdxh.supabase.co/functions/v1/support-api',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', (select value from public.support_settings where key = 'cron_key')),
    body := '{"action":"sla_tick"}'::jsonb
  )
$$);
select cron.schedule('support-ask-log-trim', '17 3 * * *', $$ delete from public.support_ask_log where at < now() - interval '2 days' $$);
