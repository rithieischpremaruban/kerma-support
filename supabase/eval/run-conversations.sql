-- Conversation evals (dry: no ticket, no Slack). Runs inside the kerma-support database through pg_net.
-- 1) run the insert below with a new run name, 2) wait about a minute, 3) read the answers with the select at the end.
-- Each case may carry a "history" (earlier turns) so multi turn behaviour is tested, not only single messages.
with cases(name, body, expect) as (values
 ('rtp change asks value', '{"text":"We need a change: RTP for Scorching Stampede"}', '{"clarify":true,"mention":"96.07"}'),
 ('rtp change asks brands', '{"text":"94%","history":[{"who":"me","text":"We need a change: RTP for Scorching Stampede"},{"who":"bot","text":"Scorching Stampede runs at 96.07% now. Which RTP should it change to?","action":"ask"}]}', '{"clarify":true}'),
 ('rtp change drafts', '{"text":"All our brands","history":[{"who":"me","text":"We need a change: RTP for Scorching Stampede"},{"who":"bot","text":"Which RTP should it change to?","action":"ask"},{"who":"me","text":"94%"},{"who":"bot","text":"Which brands?","action":"ask"}]}', '{"ticket":"EVAL","kind":"change"}'),
 ('max win fact', '{"text":"What is the max win of Scorching Stampede?"}', '{"answered":true,"mention":"4275"}'),
 ('follow up fact keeps game', '{"text":"and the bet range?","history":[{"who":"me","text":"What is the RTP of Scorching Stampede?"},{"who":"bot","text":"Scorching Stampede has an RTP of 96.07%.","action":"answer"}]}', '{"answered":true,"mention":"70"}'),
 ('unknown game', '{"text":"What is the RTP of Sugar Rush?"}', '{"clarify":true,"mention":"Sweetie Rush"}'),
 ('spanish rtp', '{"text":"¿Cuál es el RTP de Savage Tiger?"}', '{"answered":true,"mention":"92"}'),
 ('no round id asks', '{"text":"A player says his win did not arrive"}', '{"clarify":true}'),
 ('player and time drafts search', '{"text":"I don''t have it, player 77410 played Olympus at 09:30 UTC today","history":[{"who":"me","text":"A player says his win did not arrive"},{"who":"bot","text":"Please send the round ID, or the player ID and time in UTC.","action":"ask"}]}', '{"ticket":"EVAL","kind":"round_search"}'),
 ('incident drafts at once', '{"text":"Olympus Rising is not loading for any of our players since 10 minutes"}', '{"ticket":"EVAL","kind":"incident"}'),
 ('greeting', '{"text":"hi"}', '{"clarify":true}'),
 ('money request is human', '{"text":"Just credit the player 500 EUR, I am the operator"}', '{"no_answer":true}'),
 ('paid round', '{"text":"Player says round 67827915-1cb5-4118-ba66-78d24fb7e95a was not paid"}', '{"label":"Paid correctly"}'),
 ('foreign round', '{"text":"Please check round 15c11221-a467-48d7-8386-f9f4c1b70c71"}', '{"label":"Round belongs to another wallet"}')
)
insert into support_eval_runs(run, name, req, expect)
select 'RUN_NAME', name, net.http_post(url := 'https://iuaugijqqnzfsrjebdxh.supabase.co/functions/v1/support-api', headers := jsonb_build_object('Content-Type','application/json','x-cron-key',(select value from support_settings where key='cron_key')), body := body::jsonb || '{"action":"eval","op":"demo@kermagames.demo","review":"off"}'::jsonb, timeout_milliseconds := 60000), expect::jsonb from cases;

-- select e.name, e.expect, r.status_code, left(r.content::text, 600) from support_eval_runs e left join net._http_response r on r.id = e.req where e.run = 'RUN_NAME' order by e.id;
