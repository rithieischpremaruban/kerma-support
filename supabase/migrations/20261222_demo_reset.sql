-- Demo reset: the five demo tickets are kept as a snapshot. A reset archives every other ticket of the demo
-- operator, puts the five back exactly as they were, and gives the open ones fresh deadlines.
create table if not exists support_demo_seed (kind text not null, id bigint not null, ticket_id bigint not null, row jsonb not null, taken_at timestamptz not null default now(), primary key (kind, id));
alter table support_demo_seed enable row level security;

insert into support_demo_seed (kind, id, ticket_id, row)
select 'ticket', t.id, t.id, to_jsonb(t) from support_tickets t where t.ref in ('KS-00001','KS-00002','KS-00003','KS-00004','KS-00006')
on conflict do nothing;
insert into support_demo_seed (kind, id, ticket_id, row)
select 'event', e.id, e.ticket_id, to_jsonb(e) from support_ticket_events e join support_tickets t on t.id = e.ticket_id where t.ref in ('KS-00001','KS-00002','KS-00003','KS-00004','KS-00006')
on conflict do nothing;

create or replace function support_demo_reset() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  demo_keys text[];
  seed_ids bigint[];
  archived text;
  cols text;
begin
  select array_agg(key) into demo_keys from support_operators where demo;
  select array_agg(id) into seed_ids from support_demo_seed where kind = 'ticket';
  if demo_keys is null or seed_ids is null then return jsonb_build_object('error', 'No demo operator or no snapshot'); end if;

  -- 1. Archive, then remove, everything the demo operator created besides the five
  insert into support_archive.tickets_20261218 select t.* from support_tickets t
    where t.operator_key = any(demo_keys) and t.id <> all(seed_ids) and not exists (select 1 from support_archive.tickets_20261218 a where a.id = t.id);
  insert into support_archive.ticket_events_20261218 select e.* from support_ticket_events e join support_tickets t on t.id = e.ticket_id
    where t.operator_key = any(demo_keys) and t.id <> all(seed_ids) and not exists (select 1 from support_archive.ticket_events_20261218 a where a.id = e.id);
  select string_agg(ref, ', ' order by ref) into archived from support_tickets where operator_key = any(demo_keys) and id <> all(seed_ids);
  delete from support_ticket_events where ticket_id in (select id from support_tickets where operator_key = any(demo_keys) and id <> all(seed_ids));
  delete from support_tickets where operator_key = any(demo_keys) and id <> all(seed_ids);

  -- 2. Put the five back as they were. Generated columns (the reference) are left out; they are computed from the id
  delete from support_ticket_events where ticket_id = any(seed_ids);
  delete from support_tickets where id = any(seed_ids);
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into cols from information_schema.columns
    where table_schema = 'public' and table_name = 'support_tickets' and is_generated = 'NEVER';
  execute format('insert into support_tickets (%1$s) overriding system value select %1$s from (select (jsonb_populate_record(null::support_tickets, s.row)).* from support_demo_seed s where s.kind = ''ticket'') x', cols);
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into cols from information_schema.columns
    where table_schema = 'public' and table_name = 'support_ticket_events' and is_generated = 'NEVER';
  execute format('insert into support_ticket_events (%1$s) overriding system value select %1$s from (select (jsonb_populate_record(null::support_ticket_events, s.row)).* from support_demo_seed s where s.kind = ''event'') x', cols);

  -- 3. Fresh deadlines for the open ones, as if they came in five minutes ago
  update support_tickets set first_response_due = now() - interval '5 minutes' + (first_response_due - created_at),
    created_at = now() - interval '5 minutes', updated_at = now(), sla_alerted_at = null, nudged_at = null
  where id = any(seed_ids) and status = 'open';

  return jsonb_build_object('ok', true, 'archived', coalesce(archived, ''), 'open', (select count(*) from support_tickets where id = any(seed_ids) and status = 'open'));
end $$;
revoke all on function support_demo_reset() from public, anon, authenticated;
