-- Telegram groups: which operator a group belongs to, and every group the bot was added to (to assign it)
alter table public.support_operators add column if not exists telegram_chats text[] not null default '{}';
create table if not exists public.support_telegram_chats (chat_id text primary key, title text, kind text, seen_at timestamptz not null default now(), active boolean not null default true);
alter table public.support_telegram_chats enable row level security;
-- Telegram usernames of Kerma people, comma separated: their replies in a group count as Kerma's answer
insert into public.support_settings(key, value) values ('telegram_kerma_usernames', '') on conflict (key) do nothing;
