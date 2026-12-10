-- Self-check for supabase/migrations/*_sync_rate_limit.sql: normal syncs work, a flood of events is refused. Rolls back by raising 'PASS: ...'.
do $$
declare a uuid := gen_random_uuid(); r jsonb;
begin
  insert into auth.users (id, email, email_confirmed_at, raw_app_meta_data) values (a, a || '@test.local', now(), '{"provider":"google"}');
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  r := public.sync(jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'k', 'todo', 'task', 'q1')), 420);
  if (r->>'pts')::int < 1 then raise exception 'FAIL: sync after rate-limit change, got %', r; end if;
  reset role;
  insert into public.events (user_id, id, k) select a, gen_random_uuid(), 'xp' from generate_series(1, 3001);
  set local role authenticated;
  begin perform public.sync('[]'); raise exception 'FAIL: flood not stopped';
  exception when others then if sqlerrm <> 'too_many' then raise exception 'FAIL: rate limit error %', sqlerrm; end if; end;
  reset role;
  if (select tz from public.profiles where id = a) <> 420 then raise exception 'FAIL: tz not stored'; end if;
  raise exception 'PASS: sync rate limit (rolled back)';
end $$;
