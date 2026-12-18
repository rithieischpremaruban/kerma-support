-- Balances from Kerma's round data, so a ClickHouse round can prove the payout (balance change = win minus bet)
alter table support_rounds_cache add column if not exists balance_before numeric;
alter table support_rounds_cache add column if not exists balance_after numeric;
