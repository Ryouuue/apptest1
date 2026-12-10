-- Tempo AI, round 2: pictures/files per window (Free 5, Pro 10, Scholar no limit; the limits live in the edge function),
-- tokens per app feature for the battery's breakdown, and a developer switch to try each plan and refill tokens.
alter table private.ai_quota add column uploads integer not null default 0 check (uploads >= 0), add column use jsonb not null default '{}';

drop function public.ai_spend(uuid, integer, integer);
-- p_tokens = 0 and p_upload = 0 read the window; otherwise add them (and the tokens to p_feature's share). An old window starts over.
create function public.ai_spend(p_user uuid, p_tokens integer default 0, p_hours integer default 3, p_upload integer default 0, p_feature text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q private.ai_quota; r text; d text; f text := left(coalesce(p_feature, ''), 20); t integer := least(greatest(p_tokens, 0), 1000000);
begin
  insert into private.ai_quota (user_id) values (p_user) on conflict (user_id) do nothing;
  select * into q from private.ai_quota where user_id = p_user for update;
  if t > 0 or p_upload > 0 then
    if q.win_start + make_interval(hours => greatest(p_hours, 1)) <= now() then q.win_start := now(); q.used := 0; q.uploads := 0; q.use := '{}'; end if;
    update private.ai_quota set win_start = q.win_start, used = q.used + t, uploads = q.uploads + least(greatest(p_upload, 0), 10),
      use = case when f = '' or t = 0 then q.use else q.use || jsonb_build_object(f, coalesce((q.use ->> f)::integer, 0) + t) end
      where user_id = p_user returning * into q;
  end if;
  select role into r from public.profiles where id = p_user;
  select value into d from public.app_config where key = 'ai_default_plan';
  return jsonb_build_object('plan', coalesce(q.plan, case when r = 'dev' then 'scholar' end, d, 'free'), 'used', q.used, 'uploads', q.uploads, 'use', q.use, 'win_start', q.win_start);
end $$;

-- Developers only: kind 'plan' sets your own plan ('' = back to the default), kind 'refill' empties your window.
create function public.dev_ai(kind text, arg text default '') returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if not exists (select 1 from public.profiles p where p.id = uid and p.role = 'dev') then raise exception 'forbidden'; end if;
  insert into private.ai_quota (user_id) values (uid) on conflict (user_id) do nothing;
  if kind = 'plan' then update private.ai_quota set plan = nullif(arg, '') where user_id = uid;
  elsif kind = 'refill' then update private.ai_quota set used = 0, uploads = 0, use = '{}', win_start = now() where user_id = uid;
  else raise exception 'bad_kind'; end if;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.ai_spend(uuid, integer, integer, integer, text) from public, anon, authenticated;
grant execute on function public.ai_spend(uuid, integer, integer, integer, text) to service_role;
revoke all on function public.dev_ai(text, text) from public, anon;
grant execute on function public.dev_ai(text, text) to authenticated;
