-- Medals for signing in and for reaching the worldwide leaderboard's top 100, top 10, top 3 and number one, with bigger rewards
-- than the usual 5 points. The server checks the place itself (private.grank, the leaderboard's own order); the first-sign-in
-- import can never bring these in, and the app learns its own place from every sync (private.state 'grank').

create or replace function private.grank(uid uuid) returns integer language sql stable set search_path = '' as $$
  select r.n::int from (select s.user_id, row_number() over (order by s.pts_total desc, s.study_min desc, p.created_at) as n
    from public.user_stats s join public.profiles p on p.id = s.user_id) r where r.user_id = uid $$;

create or replace function private.medal_ids() returns text[] language sql immutable set search_path = '' as $$
  select array['first', 's3', 's7', 'w2', 'h1', 'h10', 'quiz', 'perfect', 'arch', 'writer', 'owl', 'lark', 'chap', 'course', 'lvl5', 'lesson', 'cards', 'quests', 'todo1', 'todo25', 'frog', 'guide',
    'signin', 'top100', 'top10', 'top3', 'top1'] $$;

create or replace function private.medal_ok(m text, s public.user_stats) returns boolean language sql stable set search_path = '' as $$
  select coalesce(m = any (private.medal_ids()), false) and case m
    when 'first' then s.study_min > 0 when 'h1' then s.study_min >= 60 when 'h10' then s.study_min >= 600 when 'lvl5' then s.xp >= 1600 when 'guide' then s.tutorial
    when 'top100' then coalesce(private.grank(s.user_id) <= 100, false) when 'top10' then coalesce(private.grank(s.user_id) <= 10, false)
    when 'top3' then coalesce(private.grank(s.user_id) <= 3, false) when 'top1' then coalesce(private.grank(s.user_id) = 1, false)
    else true end $$; -- 'signin': any sync is signed in

-- Points a medal pays once (js/logic.js ACH pts shows the same numbers).
create or replace function private.medal_pts(m text) returns integer language sql immutable set search_path = '' as $$
  select case m when 'signin' then 20 when 'top100' then 25 when 'top10' then 50 when 'top3' then 100 when 'top1' then 200 else 5 end $$;

create or replace function private.state(uid uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'pts', s.pts, 'pts_total', s.pts_total, 'xp', s.xp, 'study_min', s.study_min,
    'streak', case when s.last_day >= private.today(uid) - 1 then s.streak else 0 end,
    'gift', s.gift, 'imported', s.imported, 'tutorial', s.tutorial, 'role', p.role, 'name', p.name, 'country', p.country, 'region', p.region,
    'avatar_url', p.avatar_url, 'google_pic', p.google_pic, 'look', p.look, 'joined', p.created_at, 'medals', private.medal_map(uid), 'grank', private.grank(uid),
    'owned', coalesce((select jsonb_object_agg(o.item_id, (extract(epoch from o.at) * 1000)::bigint) from public.owned_items o where o.user_id = uid), '{}'))
  from public.user_stats s join public.profiles p on p.id = s.user_id where s.user_id = uid $$;

-- sync: as before, except a medal pays private.medal_pts.
create or replace function public.sync(batch jsonb default '[]', tz_min integer default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  s public.user_stats;
  e jsonb; eid uuid; k text; dp integer; amt integer; paid integer; d date; hr integer;
  denied jsonb := '[]';
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if jsonb_typeof(batch) is distinct from 'array' or jsonb_array_length(batch) > 50 then raise exception 'bad_events'; end if;
  if (select count(*) from (select 1 from public.events v where v.user_id = uid and v.at > now() - interval '1 day' limit 3001) x) > 3000 then raise exception 'too_many'; end if;
  if tz_min between -720 and 840 then update public.profiles p set tz = tz_min where p.id = uid and p.tz <> tz_min; end if;
  select * into s from public.user_stats u where u.user_id = uid for update;
  d := greatest(private.today(uid), s.day);
  hr := extract(hour from now() at time zone 'utc' + make_interval(mins => (select p.tz from public.profiles p where p.id = uid)));
  if s.day is distinct from d then s.day := d; s.day_todo := 0; s.day_xp := 0; s.day_min := 0; s.day_jobs := false; end if;

  for e in select value from jsonb_array_elements(batch) loop
    dp := 0; amt := 0; paid := null;
    if jsonb_typeof(e) <> 'object' or coalesce(e ->> 'id', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then continue; end if;
    eid := (e ->> 'id')::uuid; k := e ->> 'k';
    if k is null or k not in ('todo', 'untodo', 'medal', 'xp', 'study', 'jobs', 'gift', 'tutorial') then continue; end if;
    insert into public.events (user_id, id, k) values (uid, eid, k) on conflict do nothing;
    if not found then continue; end if;

    case k
      when 'todo' then
        if s.day_todo < 20 and coalesce(e ->> 'task', '') <> '' then
          dp := least(20 - s.day_todo, case when e ->> 'frog' = 'true' and hr < 12 then 3 else 1 end);
          insert into public.todo_paid (user_id, task, pts) values (uid, left(e ->> 'task', 40), dp) on conflict do nothing;
          if found then s.day_todo := s.day_todo + dp; else dp := 0; end if;
        end if;
      when 'untodo' then
        delete from public.todo_paid t where t.user_id = uid and t.task = left(e ->> 'task', 40) returning t.pts into paid;
        if paid is not null then dp := -paid; s.day_todo := greatest(0, s.day_todo - paid); end if;
      when 'medal' then
        if private.medal_ok(e ->> 'm', s) then
          insert into public.medals (user_id, id) values (uid, e ->> 'm') on conflict do nothing;
          if found then dp := private.medal_pts(e ->> 'm'); end if;
        else denied := denied || to_jsonb(coalesce(e ->> 'm', ''));
        end if;
      when 'xp' then
        amt := greatest(0, least(private.int(e ->> 'n'), 80, 1500 - s.day_xp));
        s.xp := s.xp + amt; s.day_xp := s.day_xp + amt;
      when 'study' then
        amt := greatest(0, least(private.int(e ->> 'min'), 180, 960 - s.day_min));
        if amt > 0 then
          s.study_min := s.study_min + amt; s.day_min := s.day_min + amt; s.xp := s.xp + amt * 2;
          if s.last_day is distinct from d then s.streak := case when s.last_day = d - 1 then s.streak + 1 else 1 end; s.last_day := d; end if;
        end if;
      when 'jobs' then if not s.day_jobs then s.day_jobs := true; dp := 5; end if;
      when 'gift' then if not s.gift then s.gift := true; dp := 150; end if;
      when 'tutorial' then if not s.tutorial then s.tutorial := true; dp := 100; end if;
    end case;

    s.pts := greatest(0, s.pts + dp);
    s.pts_total := greatest(0, s.pts_total + dp);
    if dp <> 0 or amt <> 0 then update public.events v set n = case when dp <> 0 then dp else amt end where v.user_id = uid and v.id = eid; end if;
  end loop;

  update public.user_stats u set xp = s.xp, pts = s.pts, pts_total = s.pts_total, study_min = s.study_min, streak = s.streak, last_day = s.last_day,
    day = s.day, day_todo = s.day_todo, day_xp = s.day_xp, day_min = s.day_min, day_jobs = s.day_jobs, gift = s.gift, tutorial = s.tutorial
  where u.user_id = uid;
  if random() < 0.05 then delete from public.events v where v.user_id = uid and v.at < now() - interval '45 days'; end if;
  return private.state(uid) || jsonb_build_object('denied', denied);
end $$;

-- import_local: as before, but medals that are earned only on the server (sign-in, leaderboard places) are never imported.
create or replace function public.import_local(p_pts integer, p_xp integer, p_min integer, p_medals text[], p_owned text[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); add_pts integer := least(greatest(coalesce(p_pts, 0), 0), 500);
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  update public.user_stats u set imported = true, pts = u.pts + add_pts, pts_total = u.pts_total + add_pts,
    xp = u.xp + least(greatest(coalesce(p_xp, 0), 0), 5000), study_min = u.study_min + least(greatest(coalesce(p_min, 0), 0), 6000)
  where u.user_id = uid and not u.imported;
  if found then
    insert into public.medals (user_id, id) select uid, x from unnest(p_medals[1:40]) x
      where x = any (private.medal_ids()) and x <> all (array['signin', 'top100', 'top10', 'top3', 'top1']) on conflict do nothing;
    insert into public.owned_items (user_id, item_id)
      select uid, c.id from (select si.id, sum(si.price) over (order by si.price, si.id) as run from public.shop_items si where si.id = any (p_owned[1:100])) c
      where c.run <= 1000 on conflict do nothing;
  end if;
  return private.state(uid);
end $$;

revoke all on all functions in schema private from public, anon, authenticated;
