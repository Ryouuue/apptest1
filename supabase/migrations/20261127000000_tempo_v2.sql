-- Tempo v2: developer roles instead of owner titles, the "Admin." shop item, the tutorial reward and Guide medal,
-- uploaded profile pictures (own folder in the public avatars bucket) and board_stats for the leaderboard side panel.

-- ---------- roles: 'user' or 'dev' (the developers' Google accounts); Owner and Co-owner titles are gone ----------
create function private.is_dev(email text, app_meta jsonb, confirmed timestamptz) returns boolean language sql immutable set search_path = '' as $$
  select lower(email) in ('bima.artiono@gmail.com', 'maherrandiy@gmail.com') and app_meta ->> 'provider' = 'google' and confirmed is not null $$;
update public.profiles set role = 'dev' where role in ('owner', 'coowner');
update public.profiles p set role = 'dev' from auth.users u where u.id = p.id and private.is_dev(u.email, u.raw_app_meta_data, u.email_confirmed_at);
alter table public.profiles drop constraint profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('user', 'dev'));

-- ---------- profile pictures: the Google picture is kept in google_pic; avatar_url is what others see ----------
alter table public.profiles add column google_pic text check (google_pic ~ '^https://[a-z0-9-]+\.googleusercontent\.com/' and char_length(google_pic) <= 500);
update public.profiles set google_pic = avatar_url where avatar_url ~ '^https://[a-z0-9-]+\.googleusercontent\.com/';
alter table public.profiles drop constraint profiles_avatar_url_check;
alter table public.profiles add constraint profiles_avatar_url_check check (char_length(avatar_url) <= 500 and (avatar_url ~ '^https://[a-z0-9-]+\.googleusercontent\.com/'
  or avatar_url ~ ('^https://mbdrkafxjrenltoaleyx\.supabase\.co/storage/v1/object/public/avatars/' || id::text || '/[\w.-]+(\?v=\d+)?$')));
grant update (avatar_url) on public.profiles to authenticated;

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
declare pic text := private.google_pic(new.raw_user_meta_data ->> 'avatar_url');
begin
  insert into public.profiles (id, name, avatar_url, google_pic, role) values (
    new.id, left(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')), 60), pic, pic,
    case when private.is_dev(new.email, new.raw_app_meta_data, new.email_confirmed_at) then 'dev' else 'user' end);
  insert into public.user_stats (user_id) values (new.id);
  return new;
end $$;
create or replace function private.owner_on_confirm() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if private.is_dev(new.email, new.raw_app_meta_data, new.email_confirmed_at) then update public.profiles set role = 'dev' where id = new.id and role <> 'dev'; end if;
  return new;
end $$;
drop function private.is_owner(text, jsonb, timestamptz);

-- Uploaded pictures: public to read (they show on the leaderboard), written only into the player's own folder, 256 KB at most.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('avatars', 'avatars', true, 262144, array['image/webp', 'image/jpeg', 'image/png']) on conflict (id) do nothing;
create policy "avatars own read" on storage.objects for select to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars own insert" on storage.objects for insert to authenticated with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars own update" on storage.objects for update to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars own delete" on storage.objects for delete to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------- shop: "Admin." opens the developer panel's harmless half (the server still refuses it points and levels) ----------
insert into public.shop_items (id, type, price) values ('admin', 'perk', 10000);

-- ---------- tutorial: 100 points once, and the Guide medal (only after the tutorial) ----------
alter table public.user_stats add column tutorial boolean not null default false;
create or replace function private.medal_ids() returns text[] language sql immutable set search_path = '' as $$
  select array['first', 's3', 's7', 'w2', 'h1', 'h10', 'quiz', 'perfect', 'arch', 'writer', 'owl', 'lark', 'chap', 'course', 'lvl5', 'lesson', 'cards', 'quests', 'todo1', 'todo25', 'frog', 'guide'] $$;
create or replace function private.medal_ok(m text, s public.user_stats) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(m = any (private.medal_ids()), false) and case m
    when 'first' then s.study_min > 0 when 'h1' then s.study_min >= 60 when 'h10' then s.study_min >= 600 when 'lvl5' then s.xp >= 1600 when 'guide' then s.tutorial else true end $$;
create or replace function private.state(uid uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'pts', s.pts, 'pts_total', s.pts_total, 'xp', s.xp, 'study_min', s.study_min,
    'streak', case when s.last_day >= private.today(uid) - 1 then s.streak else 0 end,
    'gift', s.gift, 'imported', s.imported, 'tutorial', s.tutorial, 'role', p.role, 'name', p.name, 'country', p.country, 'region', p.region,
    'avatar_url', p.avatar_url, 'google_pic', p.google_pic, 'look', p.look, 'joined', p.created_at, 'medals', private.medal_map(uid),
    'owned', coalesce((select jsonb_object_agg(o.item_id, (extract(epoch from o.at) * 1000)::bigint) from public.owned_items o where o.user_id = uid), '{}'))
  from public.user_stats s join public.profiles p on p.id = s.user_id where s.user_id = uid $$;

-- sync: same as sync_rate_limit plus the 'tutorial' event.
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
  -- A real player makes a few hundred events a day; a script flooding the table (free plan: 500 MB) is stopped here.
  if (select count(*) from (select 1 from public.events v where v.user_id = uid and v.at > now() - interval '1 day' limit 3001) x) > 3000 then raise exception 'too_many'; end if;
  if tz_min between -720 and 840 then update public.profiles p set tz = tz_min where p.id = uid and p.tz <> tz_min; end if;
  select * into s from public.user_stats u where u.user_id = uid for update;
  d := greatest(private.today(uid), s.day); -- the day only moves forward, so switching time zones cannot reset the daily caps
  hr := extract(hour from now() at time zone 'utc' + make_interval(mins => (select p.tz from public.profiles p where p.id = uid)));
  if s.day is distinct from d then s.day := d; s.day_todo := 0; s.day_xp := 0; s.day_min := 0; s.day_jobs := false; end if;

  for e in select value from jsonb_array_elements(batch) loop
    dp := 0; amt := 0; paid := null;
    if jsonb_typeof(e) <> 'object' or coalesce(e ->> 'id', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then continue; end if;
    eid := (e ->> 'id')::uuid; k := e ->> 'k';
    if k is null or k not in ('todo', 'untodo', 'medal', 'xp', 'study', 'jobs', 'gift', 'tutorial') then continue; end if;
    insert into public.events (user_id, id, k) values (uid, eid, k) on conflict do nothing;
    if not found then continue; end if; -- already applied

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
          if found then dp := 5; end if;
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
      when 'tutorial' then if not s.tutorial then s.tutorial := true; dp := 100; end if; -- every tab's tour finished, once
    end case;

    s.pts := greatest(0, s.pts + dp);
    s.pts_total := greatest(0, s.pts_total + dp);
    if dp <> 0 or amt <> 0 then update public.events v set n = case when dp <> 0 then dp else amt end where v.user_id = uid and v.id = eid; end if;
  end loop;

  update public.user_stats u set xp = s.xp, pts = s.pts, pts_total = s.pts_total, study_min = s.study_min, streak = s.streak, last_day = s.last_day,
    day = s.day, day_todo = s.day_todo, day_xp = s.day_xp, day_min = s.day_min, day_jobs = s.day_jobs, gift = s.gift, tutorial = s.tutorial
  where u.user_id = uid;
  if random() < 0.05 then delete from public.events v where v.user_id = uid and v.at < now() - interval '45 days'; end if; -- keep the table small
  return private.state(uid) || jsonb_build_object('denied', denied);
end $$;

-- ---------- developer tools: developers only (Admin. buyers get the panel, never these) ----------
create or replace function public.dev_grant(kind text, arg text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not exists (select 1 from public.profiles p where p.id = uid and p.role = 'dev') then raise exception 'forbidden'; end if;
  if kind = 'pts' then update public.user_stats u set pts = u.pts + 1000 where u.user_id = uid; -- spendable only: the leaderboard counts earned points
  elsif kind = 'xp' then update public.user_stats u set xp = u.xp + least(greatest(private.int(arg), 0), 100000) where u.user_id = uid;
  elsif kind = 'own' then insert into public.owned_items (user_id, item_id) select uid, si.id from public.shop_items si where si.id = arg on conflict do nothing;
  elsif kind = 'unown' then update public.profiles p set look = '{}' where p.id = uid; delete from public.owned_items o where o.user_id = uid;
  else raise exception 'bad_request';
  end if;
  return private.state(uid);
end $$;

-- ---------- board stats: joins per day (30 days, UTC), community focus this week, and the week's rising stars ----------
create index events_time on public.events (at);
create function public.board_stats() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'players', (select count(*) from public.profiles),
    'joins', (select jsonb_agg(jsonb_build_object('d', d::date, 'n', (select count(*) from public.profiles p where p.created_at >= d and p.created_at < d + interval '1 day')) order by d)
              from generate_series(date_trunc('day', now()) - interval '29 days', date_trunc('day', now()), interval '1 day') d),
    'focus_week', (select coalesce(sum(e.n), 0) from public.events e where e.k = 'study' and e.at > now() - interval '7 days'),
    'risers', (select coalesce(jsonb_agg(to_jsonb(x) order by x.gain desc), '[]') from (
        select p.id, p.name, p.avatar_url, p.look, sum(e.n)::int as gain
        from public.events e join public.profiles p on p.id = e.user_id
        where e.at > now() - interval '7 days' and e.k in ('todo', 'untodo', 'medal', 'jobs', 'gift', 'tutorial')
        group by p.id having sum(e.n) > 0 order by gain desc limit 3) x))
  where auth.uid() is not null $$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.board_stats() from public, anon;
grant execute on function public.board_stats() to authenticated;
