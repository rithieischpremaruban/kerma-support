-- Half time nudge marker and who is pinged in Slack for what (values: <@U123>, <!subteam^S123>, <!here>)
alter table public.support_tickets add column if not exists nudged_at timestamptz;
insert into public.support_settings(key, value) values ('slack_route', '{"default":"<!here>"}') on conflict (key) do nothing;
-- Morning summary in the support channel, 09:00 Madrid on weekdays (winter time)
select cron.schedule('support-morning-digest', '0 8 * * 1-5', $$ select net.http_post(url := 'https://iuaugijqqnzfsrjebdxh.supabase.co/functions/v1/support-api', headers := jsonb_build_object('Content-Type','application/json','x-cron-key',(select value from public.support_settings where key='cron_key')), body := '{"action":"digest"}'::jsonb, timeout_milliseconds := 30000) $$);
