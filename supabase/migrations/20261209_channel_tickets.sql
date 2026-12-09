-- Questions from operator Slack channels become tickets: link back to the message, and the case knows its ticket
alter table public.support_tickets add column if not exists source_url text;
alter table public.support_channel_cases add column if not exists ticket_ref text;
