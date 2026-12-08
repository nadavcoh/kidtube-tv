-- The TV's session tokens are held here (server-only table) until the TV polls them once.
alter table public.pairing_sessions add column tv_session jsonb;
