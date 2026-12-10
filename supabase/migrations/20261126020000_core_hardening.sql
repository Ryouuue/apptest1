-- Advisor fixes after tempo_core: pin search_path on the small helpers, index the shop item foreign key.
-- The remaining advisor warnings are intended: the public RPCs (sync, buy, leaderboard, ...) are SECURITY DEFINER on purpose
-- so players never touch the tables directly; events, todo_paid and feedback have RLS on with no policies (functions only).
alter function private.medal_ids() set search_path = '';
alter function private.int(text) set search_path = '';
alter function private.is_owner(text, jsonb, timestamptz) set search_path = '';
alter function private.google_pic(text) set search_path = '';
alter function private.medal_ok(text, public.user_stats) set search_path = '';
create index owned_items_item on public.owned_items (item_id);
