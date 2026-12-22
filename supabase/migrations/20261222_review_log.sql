-- Every time a person handles an answer the assistant prepared, record what they did with it,
-- whichever way they did it (console, Slack button, Slack modal, reply in the operator's channel).
-- This is the tally that decides which kinds of request the assistant may later answer on its own.
create table if not exists support_review_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  ticket_id bigint,
  ref text,
  operator_key text,
  kind text not null,
  outcome text not null check (outcome in ('unchanged', 'edited', 'discarded')),
  draft_chars int,
  reply_chars int
);
create index if not exists support_review_log_at on support_review_log (at desc);
alter table support_review_log enable row level security;

create or replace function support_review_log_capture() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  norm_draft text;
  norm_reply text;
  outcome text;
begin
  if old.draft is null then return new; end if;
  -- The assistant's own acknowledgement in an operator channel is not a review
  if new.reply is distinct from old.reply and new.reply is not null and new.reply like 'Got it, this is request %' then return new; end if;
  if new.reply is distinct from old.reply and new.reply is not null then
    norm_draft := lower(regexp_replace(btrim(old.draft), '\s+', ' ', 'g'));
    norm_reply := lower(regexp_replace(btrim(new.reply), '\s+', ' ', 'g'));
    outcome := case when norm_draft = norm_reply then 'unchanged' else 'edited' end;
  elsif new.status = 'closed' and old.status <> 'closed' then
    outcome := 'discarded';
  else
    return new;
  end if;
  insert into support_review_log (ticket_id, ref, operator_key, kind, outcome, draft_chars, reply_chars)
  values (new.id, new.ref, new.operator_key, coalesce(new.kind, 'other'), outcome, length(old.draft), length(new.reply));
  return new;
end $$;

drop trigger if exists support_review_log_capture on support_tickets;
create trigger support_review_log_capture after update of reply, draft, status on support_tickets
  for each row execute function support_review_log_capture();

-- Kinds of request the assistant may answer without review. Empty: everything is reviewed while review_mode is on.
insert into support_settings (key, value) values ('auto_categories', '') on conflict (key) do nothing;
