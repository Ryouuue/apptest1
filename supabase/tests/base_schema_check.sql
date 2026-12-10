-- Self-check for supabase/migrations/*_base_schema.sql. Run it in the SQL editor (or via MCP execute_sql).
-- It makes two throwaway auth users, checks the signup trigger and the row-level security, then rolls everything back
-- by raising 'PASS: ...' at the end. Any other error message is a failure.
do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  n int;
begin
  insert into auth.users (id, email, raw_user_meta_data) values
    (a, a || '@test.local', '{"name":"Alice"}'),
    (b, b || '@test.local', '{}');

  -- signup trigger creates a profile and a stats row for each new user
  select count(*) into n from public.profiles where id in (a, b);
  if n <> 2 then raise exception 'FAIL: expected 2 profiles, got %', n; end if;
  select count(*) into n from public.user_stats where user_id in (a, b) and xp = 0 and pts = 0;
  if n <> 2 then raise exception 'FAIL: expected 2 zeroed stats rows, got %', n; end if;
  if (select name from public.profiles where id = a) <> 'Alice' then raise exception 'FAIL: name not copied from signup metadata'; end if;

  -- act as user a
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select count(*) into n from public.user_stats;
  if n <> 1 then raise exception 'FAIL: user sees % stats rows, expected only their own', n; end if;
  select count(*) into n from public.profiles;
  if n <> 1 then raise exception 'FAIL: user sees % profiles, expected only their own', n; end if;

  -- numbers are server-written only since tempo_core (see core_check.sql); profiles stay own-row only
  update public.profiles set name = 'Mallory' where id = b; -- RLS: silently matches 0 rows
  reset role;
  if (select name from public.profiles where id = b) <> '' then raise exception 'FAIL: user changed someone else''s profile'; end if;

  -- anon (not logged in) has no access at all
  set local role anon;
  begin
    select count(*) into n from public.user_stats;
    raise exception 'FAIL: anon can read user_stats';
  exception when insufficient_privilege then null;
  end;
  reset role;

  -- users cannot write their stats row at all
  set local role authenticated;
  begin
    update public.user_stats set updated_at = '2000-01-01' where user_id = a;
    raise exception 'FAIL: user could set updated_at';
  exception when insufficient_privilege then null;
  end;
  reset role;

  -- negative values are refused even for the server
  begin
    update public.user_stats set pts = -1 where user_id = a;
    raise exception 'FAIL: negative points accepted';
  exception when check_violation then null;
  end;

  raise exception 'PASS: base schema checks (rolled back)';
end $$;
