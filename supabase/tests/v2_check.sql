-- Self-check for supabase/migrations/*_tempo_v2.sql: dev roles (no owner title), the Admin. shop item, the tutorial reward,
-- profile pictures (own upload folder only) and board_stats. Rolls back by raising 'PASS: ...'; any other message is a failure.
do $$
declare
  m uuid; -- maher's real account, if it exists (the developers already signed up; rows are rolled back)
  a uuid := gen_random_uuid(); -- a player
  r jsonb; ev jsonb;
  as_user text := 'select set_config(''request.jwt.claims'', json_build_object(''sub'', $1::text, ''role'', ''authenticated'')::text, true)';
begin
  insert into auth.users (id, email, email_confirmed_at, raw_app_meta_data, raw_user_meta_data) values
    (a, a || '@test.local', now(), '{"provider":"google"}', '{"full_name":"Alice","avatar_url":"https://lh3.googleusercontent.com/a/alice"}');

  -- roles: both developers are plain 'dev', nobody is 'owner' or 'coowner' any more
  if not private.is_dev('Bima.Artiono@gmail.com', '{"provider":"google"}', now()) or not private.is_dev('maherrandiy@gmail.com', '{"provider":"google"}', now())
    or private.is_dev('maherrandiy@gmail.com', '{"provider":"email"}', now()) or private.is_dev('x@test.local', '{"provider":"google"}', now()) then raise exception 'FAIL: dev list'; end if;
  if exists (select 1 from public.profiles p join auth.users u on u.id = p.id where lower(u.email) in ('bima.artiono@gmail.com', 'maherrandiy@gmail.com') and p.role <> 'dev') then raise exception 'FAIL: dev roles'; end if;
  select id into m from auth.users where lower(email) = 'maherrandiy@gmail.com';
  if (select role from public.profiles where id = a) <> 'user' then raise exception 'FAIL: player role'; end if;
  if exists (select 1 from public.profiles where role in ('owner', 'coowner')) then raise exception 'FAIL: owner/coowner role left'; end if;
  if (select google_pic from public.profiles where id = a) <> 'https://lh3.googleusercontent.com/a/alice' then raise exception 'FAIL: google_pic not kept'; end if;

  -- ===== player a =====
  execute as_user using a;
  set local role authenticated;

  -- tutorial: 100 points once, then the Guide medal (refused before the tutorial is done)
  r := public.sync(jsonb_build_array(jsonb_build_object('id', gen_random_uuid(), 'k', 'medal', 'm', 'guide')));
  if r->'medals' ? 'guide' or not (r->'denied' ? 'guide') then raise exception 'FAIL: guide medal before tutorial, got %', r; end if;
  ev := jsonb_build_object('id', gen_random_uuid(), 'k', 'tutorial');
  r := public.sync(jsonb_build_array(ev, jsonb_build_object('id', gen_random_uuid(), 'k', 'tutorial'), jsonb_build_object('id', gen_random_uuid(), 'k', 'medal', 'm', 'guide')));
  if (r->>'pts')::int <> 105 or (r->>'pts_total')::int <> 105 or not (r->'medals' ? 'guide') then raise exception 'FAIL: tutorial reward, got %', r; end if;

  -- Admin. is in the shop at 10000 and gives no dev powers on the server
  if (select price from public.shop_items where id = 'admin') <> 10000 then raise exception 'FAIL: admin item price'; end if;
  reset role;
  update public.user_stats set pts = 10500 where user_id = a;
  set local role authenticated;
  r := public.buy('admin', gen_random_uuid());
  if not (r->'owned' ? 'admin') or (r->>'pts')::int <> 500 then raise exception 'FAIL: buying admin, got %', r; end if;
  begin perform public.dev_grant('pts', null); raise exception 'FAIL: admin buyer used dev_grant';
  exception when others then if sqlerrm <> 'forbidden' then raise exception 'FAIL: dev_grant error %', sqlerrm; end if; end;

  -- profile picture: own upload folder, own Google picture, or none; never someone else's folder or another site
  update public.profiles set avatar_url = 'https://mbdrkafxjrenltoaleyx.supabase.co/storage/v1/object/public/avatars/' || a || '/avatar.webp?v=123' where id = a;
  update public.profiles set avatar_url = 'https://lh3.googleusercontent.com/a/alice' where id = a;
  update public.profiles set avatar_url = null where id = a;
  begin update public.profiles set avatar_url = 'https://mbdrkafxjrenltoaleyx.supabase.co/storage/v1/object/public/avatars/' || gen_random_uuid() || '/avatar.webp' where id = a; raise exception 'FAIL: used another player''s picture';
  exception when others then if sqlerrm not in ('bad_picture') and sqlerrm not like '%check%' then raise exception 'FAIL: picture error %', sqlerrm; end if; end;
  begin update public.profiles set avatar_url = 'https://evil.example/x.png' where id = a; raise exception 'FAIL: picture from another site';
  exception when others then if sqlerrm not in ('bad_picture') and sqlerrm not like '%check%' then raise exception 'FAIL: picture error %', sqlerrm; end if; end;

  -- board stats: joins per day for 30 days, totals, and the week's rising stars
  r := public.board_stats();
  if jsonb_array_length(r->'joins') <> 30 or (r->'joins'->29->>'n')::int < 1 or (r->>'players')::int < 1 then raise exception 'FAIL: joins, got %', r->'joins'->29; end if;
  if not exists (select 1 from jsonb_array_elements(r->'risers') x where (x->>'id')::uuid = a and (x->>'gain')::int = 105 and not x ? 'email') then raise exception 'FAIL: risers, got %', r->'risers'; end if;
  reset role;

  -- ===== developer =====
  if m is not null then
    execute as_user using m;
    set local role authenticated;
    r := public.dev_grant('pts', null);
    if r->>'role' <> 'dev' then raise exception 'FAIL: dev grant, got %', r; end if;
    reset role;
  end if;

  -- signed out: no stats
  set local role anon;
  begin perform public.board_stats(); raise exception 'FAIL: anon read board_stats';
  exception when insufficient_privilege then null; end;
  reset role;

  raise exception 'PASS: v2 checks (rolled back)';
end $$;
