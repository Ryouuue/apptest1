-- Tempo AI on the server: the AppVerse key lives in Vault (secret 'appverse_key', added by hand, never in a migration),
-- and each user's token window lives in private.ai_quota. Only the 'ai' edge function (service role) calls these functions.

create table private.ai_quota (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plan text check (plan in ('free', 'pro', 'scholar')), -- null: the default plan (devs get scholar; everyone else app_config ai_default_plan)
  win_start timestamptz not null default now(),
  used integer not null default 0 check (used >= 0)
);
alter table private.ai_quota enable row level security; -- no policies: only the functions below touch it

-- Plans ship with the payment update; until then everyone (except devs) gets this one. Changing it needs no app update.
insert into public.app_config (key, value) values ('ai_default_plan', 'free') on conflict (key) do nothing;

-- p_tokens = 0 reads the user's plan and window; > 0 adds the tokens one reply used. A window older than p_hours starts over.
create function public.ai_spend(p_user uuid, p_tokens integer default 0, p_hours integer default 3) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q private.ai_quota; r text; d text;
begin
  insert into private.ai_quota (user_id) values (p_user) on conflict (user_id) do nothing;
  select * into q from private.ai_quota where user_id = p_user for update;
  if p_tokens > 0 then
    if q.win_start + make_interval(hours => greatest(p_hours, 1)) <= now() then q.win_start := now(); q.used := 0; end if;
    update private.ai_quota set win_start = q.win_start, used = q.used + least(p_tokens, 1000000) where user_id = p_user returning * into q;
  end if;
  select role into r from public.profiles where id = p_user;
  select value into d from public.app_config where key = 'ai_default_plan';
  return jsonb_build_object('plan', coalesce(q.plan, case when r = 'dev' then 'scholar' end, d, 'free'), 'used', q.used, 'win_start', q.win_start);
end $$;

create function public.ai_key() returns text language sql stable security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'appverse_key' limit 1
$$;

revoke all on function public.ai_spend(uuid, integer, integer), public.ai_key() from public, anon, authenticated;
grant execute on function public.ai_spend(uuid, integer, integer), public.ai_key() to service_role;
