-- Per operator switch: may the bot write in that operator's Slack Connect channel (receipt, follow up question, approved answer)
alter table public.support_operators add column if not exists bot_replies boolean not null default false;
alter table public.support_tickets add column if not exists reply_in_channel boolean not null default false;
