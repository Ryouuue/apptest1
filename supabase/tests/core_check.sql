-- Self-check for the server-authoritative economy (supabase/migrations/*_tempo_core.sql).
-- Makes throwaway users, drives every RPC as them, then rolls everything back by raising 'PASS: ...'. Any other message is a failure.
do $$
declare
  o uuid := gen_random_uuid(); -- the owner (Google sign-in with the owner's address)
  a uuid := gen_random_uuid(); -- a normal player
  b uuid := gen_random_uuid(); -- another player, other country
  q uuid := gen_random_uuid(); -- one buy request, sent twice
  r jsonb; n int; ev jsonb; h int;
  as_user text := 'select set_config(''request.jwt.claims'', json_build_object(''sub'', $1::text, ''role'', ''authenticated'')::text, true)';
begin
  insert into auth.users (id, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data) values
    (o, 'Bima.Artiono@gmail.com', now(), '{"provider":"google"}', '{"full_name":"Bima","avatar_url":"https://lh3.googleusercontent.com/a/x"}'),
    (a, a || '@test.local', now(), '{"provider":"google"}', '{"full_name":"Alice","avatar_url":"https://evil.example/x.png"}'),
    (b, b || '@test.local', now(), '{"provider":"google"}', '{"name":"Bob"}');

  -- signup: roles, names, only Google picture URLs kept
  if (select role from public.profiles where id = o) <> 'owner' then raise exception 'FAIL: owner role not set'; end if;
  if (select role from public.profiles where id = a) <> 'user' then raise exception 'FAIL: player got a role'; end if;
  if (select name from public.profiles where id = a) <> 'Alice' then raise exception 'FAIL: full_name not used'; end if;
  if (select avatar_url from public.profiles where id = a) is not null then raise exception 'FAIL: non-Google avatar URL kept'; end if;
  if (select avatar_url from public.profiles where id = o) is null then raise exception 'FAIL: Google avatar URL dropped'; end if;

  -- ===== player a =====
  execute as_user using a;
  set local role authenticated;

  -- the client cannot write its own numbers (server overrides client)
  begin update public.user_stats set pts = 9999 where user_id = a; raise exception 'FAIL: client wrote pts';
  exception when insufficient_privilege then null; end;
  begin update public.profiles set role = 'owner' where id = a; raise exception 'FAIL: client changed role';
  exception when insufficient_privilege then null; end;

  -- to-do points: paid once per event id and once per task, frog only before noon, 20 a day
  ev := jsonb_build_object('id', gen_random_uuid(), 'k', 'todo', 'task', 't1', 'frog', true);
  r := public.sync(jsonb_build_array(ev, ev));
  h := extract(hour from now() at time zone 'utc');
  if (r->>'pts')::int <> (case when h < 12 then 3 else 1 end) then raise exception 'FAIL: todo/frog paid %, hour %', r->>'pts', h; end if;
  r := public.sync(jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'k', 'todo', 'task', 't1')));
  if (r->>'pts')::int <> (case when h < 12 then 3 else 1 end) then raise exception 'FAIL: same task paid twice'; end if;
  r := public.sync((select jsonb_agg(jsonb_build_object('id', gen_random_uuid(), 'k', 'todo', 'task', 'x' || i)) from generate_series(1, 30) i));
  if (r->>'pts')::int <> 20 then raise exception 'FAIL: daily to-do cap, got %', r->>'pts'; end if;
  r := public.sync(jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'k', 'untodo', 'task', 'x1')));
  if (r->>'pts')::int <> 19 or (r->>'pts_total')::int <> 19 then raise exception 'FAIL: uncross refund, got % / %', r->>'pts', r->>'pts_total'; end if;

  -- junk events are skipped, never break the batch
  r := public.sync('[{"id":"nope","k":"todo"},{"k":"xp","n":5},{"id":"00000000-0000-0000-0000-000000000001","k":"xp","n":"lots"},{"id":"00000000-0000-0000-0000-000000000002","k":"warp"}]');
  if (r->>'xp')::int <> 0 then raise exception 'FAIL: junk events changed xp'; end if;

  -- xp: 80 per event, 1500 a day
  r := public.sync(jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'k', 'xp', 'n', 100000)));
  if (r->>'xp')::int <> 80 then raise exception 'FAIL: xp event cap, got %', r->>'xp'; end if;
  r := public.sync((select jsonb_agg(jsonb_build_object('id', gen_random_uuid(), 'k', 'xp', 'n', 80)) from generate_series(1, 30) i));
  if (r->>'xp')::int <> 1500 then raise exception 'FAIL: xp daily cap, got %', r->>'xp'; end if;

  -- study: 180 min per session, 2 xp a minute, streak starts
  r := public.sync(jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'k', 'study', 'min', 500)));
  if (r->>'study_min')::int <> 180 or (r->>'xp')::int <> 1860 or (r->>'streak')::int <> 1 then raise exception 'FAIL: study, got %', r; end if;

  -- medals: unknown and unearned ones refused, real ones pay 5 once
  r := public.sync(jsonb_build_array(
    jsonb_build_object('id', gen_random_uuid(), 'k', 'medal', 'm', 'quiz'),
    jsonb_build_object('id', gen_random_uuid(), 'k', 'medal', 'm', 'quiz'),
    jsonb_build_object('id', gen_random_uuid(), 'k', 'medal', 'm', 'h10'),
    jsonb_build_object('id', gen_random_uuid(), 'k', 'medal', 'm', 'hacker')));
  if (r->>'pts')::int <> 24 or not (r->'medals' ? 'quiz') or r->'medals' ? 'h10' then raise exception 'FAIL: medals, got %', r; end if;
  if not (r->'denied' ? 'h10') then raise exception 'FAIL: denied medal not reported'; end if;

  -- one-time gift and Capri jobs (once a day)
  r := public.sync(jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'k', 'gift'), jsonb_build_object('id', gen_random_uuid(), 'k', 'gift'),
    jsonb_build_object('id', gen_random_uuid(), 'k', 'jobs'), jsonb_build_object('id', gen_random_uuid(), 'k', 'jobs')));
  if (r->>'pts')::int <> 179 then raise exception 'FAIL: gift/jobs paid %, want 179', r->>'pts'; end if;

  -- buying: price from the server, atomic, idempotent
  begin perform public.buy('mate-capri', gen_random_uuid()); raise exception 'FAIL: bought without enough points';
  exception when others then if sqlerrm <> 'not_enough' then raise exception 'FAIL: buy error %', sqlerrm; end if; end;
  begin perform public.buy('no-such-item', gen_random_uuid()); raise exception 'FAIL: bought unknown item';
  exception when others then if sqlerrm <> 'unknown_item' then raise exception 'FAIL: buy error %', sqlerrm; end if; end;
  r := public.buy('cur-flame', q);
  if (r->>'pts')::int <> 139 or not (r->'owned' ? 'cur-flame') then raise exception 'FAIL: buy, got %', r; end if;
  r := public.buy('cur-flame', q); -- the same request retried: no second charge
  if (r->>'pts')::int <> 139 then raise exception 'FAIL: retried buy charged twice'; end if;
  begin perform public.buy('cur-flame', gen_random_uuid()); raise exception 'FAIL: bought an owned item';
  exception when others then if sqlerrm <> 'owned' then raise exception 'FAIL: buy error %', sqlerrm; end if; end;

  -- dev tools are refused to players
  begin perform public.dev_grant('pts', null); raise exception 'FAIL: player used dev_grant';
  exception when others then if sqlerrm <> 'forbidden' then raise exception 'FAIL: dev_grant error %', sqlerrm; end if; end;

  -- profile: own fields only, worn cosmetics must be owned
  update public.profiles set name = 'Alice B', country = 'ID', region = '  west   java ' where id = a;
  if (select region from public.profiles where id = a) <> 'West Java' then raise exception 'FAIL: region not tidied'; end if;
  begin update public.profiles set look = '{"frame":"fr-berry"}' where id = a; raise exception 'FAIL: wore an unowned frame';
  exception when others then if sqlerrm <> 'not_owned' then raise exception 'FAIL: look error %', sqlerrm; end if; end;
  update public.profiles set look = '{"cursor":"cur-flame","title":"quiz","banner":"mint"}' where id = a;
  begin update public.profiles set look = '{"title":"h10"}' where id = a; raise exception 'FAIL: title from an unwon medal';
  exception when others then if sqlerrm <> 'not_owned' then raise exception 'FAIL: look error %', sqlerrm; end if; end;
  select count(*) into n from public.profiles; -- RLS: still only their own row
  if n <> 1 then raise exception 'FAIL: player sees % profiles', n; end if;

  -- import runs once, with caps
  r := public.import_local(99999, 99999, 99999, array['s7', 'bogus'], array['mate-capri', 'buddy-jiren', 'graphite', 'forge', 'summit', 'lime', 'buddy-pink', 'nope']);
  if (r->>'pts')::int <> 639 or (r->>'pts_total')::int <> 679 then raise exception 'FAIL: import points, got %', r; end if;
  if (r->>'study_min')::int <> 6180 or (r->>'xp')::int <> 6860 then raise exception 'FAIL: import study/xp, got %', r; end if;
  if not (r->'medals' ? 's7') or r->'medals' ? 'bogus' then raise exception 'FAIL: import medals'; end if;
  if (select sum(s.price) from public.owned_items o join public.shop_items s on s.id = o.item_id where o.user_id = a and o.item_id <> 'cur-flame') > 1000 then raise exception 'FAIL: import item budget'; end if;
  r := public.import_local(500, 0, 0, null, null);
  if (r->>'pts')::int <> 639 then raise exception 'FAIL: import ran twice'; end if;

  -- feedback: no empty notes, 5 a day
  begin perform public.send_feedback('idea', '   '); raise exception 'FAIL: empty feedback accepted';
  exception when others then if sqlerrm <> 'bad_feedback' then raise exception 'FAIL: feedback error %', sqlerrm; end if; end;
  for n in 1..5 loop perform public.send_feedback('idea', 'more themes ' || n); end loop;
  begin perform public.send_feedback('idea', 'one too many'); raise exception 'FAIL: feedback not rate limited';
  exception when others then if sqlerrm <> 'too_many' then raise exception 'FAIL: feedback error %', sqlerrm; end if; end;
  reset role;

  -- ===== owner =====
  execute as_user using o;
  set local role authenticated;
  r := public.dev_grant('pts', null);
  if (r->>'pts')::int <> 1000 or (r->>'pts_total')::int <> 0 then raise exception 'FAIL: dev points, got %', r; end if; -- dev points never reach the leaderboard
  if r->>'role' <> 'owner' then raise exception 'FAIL: role not in state'; end if;
  update public.profiles set country = 'ID', region = 'Bali' where id = o;
  reset role;

  -- ===== b, the leaderboards =====
  update public.profiles set country = 'JP' where id = b;
  execute as_user using b;
  set local role authenticated;
  r := public.leaderboard('global', 100);
  if (r->0->>'id')::uuid <> a or (r->0->>'place')::int <> 1 or r->0 ? 'email' then raise exception 'FAIL: global board, got %', r->0; end if;
  r := public.leaderboard('national', 100); -- Bob is alone in JP
  if jsonb_array_length(r) <> 1 or (r->0->>'id')::uuid <> b then raise exception 'FAIL: national board, got %', r; end if;
  r := public.player(a);
  if r->>'name' <> 'Alice B' or not (r->'medals' ? 'quiz') or r ? 'email' or (r->>'grank')::int <> 1 then raise exception 'FAIL: player card, got %', r; end if;
  reset role;

  -- signed-out callers get nothing
  set local role anon;
  begin perform public.sync('[]'); raise exception 'FAIL: anon called sync';
  exception when insufficient_privilege then null; end;
  begin perform public.leaderboard('global', 10); raise exception 'FAIL: anon read the leaderboard';
  exception when insufficient_privilege then null; end;
  reset role;

  raise exception 'PASS: core checks (rolled back)';
end $$;
