-- Tempo core: the server owns points, XP, study time, medals and purchases ("server overrides client").
-- The app sends events (finished a to-do, studied 25 min, won a medal); the server applies its own rules and caps and
-- answers with the real numbers, which replace whatever the app had. Buying is one atomic call with a retry-safe id.
-- Players can read their own rows only; everything about other players goes through leaderboard() and player().

create schema if not exists private; -- helpers the Data API never exposes
revoke all on schema private from public, anon, authenticated;

-- ---------- helpers ----------
create function private.medal_ids() returns text[] language sql immutable as $$
  select array['first', 's3', 's7', 'w2', 'h1', 'h10', 'quiz', 'perfect', 'arch', 'writer', 'owl', 'lark', 'chap', 'course', 'lvl5', 'lesson', 'cards', 'quests', 'todo1', 'todo25', 'frog'] $$;
-- Untrusted JSON numbers: anything that is not a plain integer counts as 0 (never an error that would stall the app's queue).
create function private.int(t text) returns integer language sql immutable as $$ select case when t ~ '^-?\d{1,9}$' then t::integer else 0 end $$;
create function private.is_owner(email text, app_meta jsonb, confirmed timestamptz) returns boolean language sql immutable as $$
  select lower(email) = 'bima.artiono@gmail.com' and app_meta ->> 'provider' = 'google' and confirmed is not null $$;
create function private.google_pic(url text) returns text language sql immutable as $$
  select case when url ~ '^https://[a-z0-9-]+\.googleusercontent\.com/' and char_length(url) <= 500 then url end $$;

-- ---------- tables ----------
alter table public.profiles
  add column country text check (country ~ '^[A-Z]{2}$'),
  add column region text check (char_length(region) <= 40),
  add column avatar_url text check (avatar_url ~ '^https://[a-z0-9-]+\.googleusercontent\.com/' and char_length(avatar_url) <= 500), -- same rule as private.google_pic, inline so players' own updates need no private function
  add column archetype text not null default '' check (char_length(archetype) <= 40),
  add column look jsonb not null default '{}' check (jsonb_typeof(look) = 'object'),
  add column role text not null default 'user' check (role in ('user', 'dev', 'owner')),
  add column tz smallint not null default 0 check (tz between -720 and 840); -- minutes from UTC; sets the player's day for daily caps

-- The app only reads its numbers now; sync(), buy() and friends write them.
revoke update (xp, pts, streak) on public.user_stats from authenticated;
revoke update on public.user_stats from authenticated;
alter table public.user_stats
  add column pts_total integer not null default 0 check (pts_total >= 0), -- points ever earned: the leaderboard score (spending does not lower it)
  add column study_min integer not null default 0 check (study_min >= 0),
  add column last_day date,  -- last day with a study session (streak)
  add column day date,       -- the day the counters below belong to
  add column day_todo smallint not null default 0,
  add column day_xp integer not null default 0,
  add column day_min integer not null default 0,
  add column day_jobs boolean not null default false,
  add column gift boolean not null default false,
  add column imported boolean not null default false;
create index user_stats_board on public.user_stats (pts_total desc, study_min desc);

-- Prices live here, so the app cannot pick its own. Keep in step with SHOP_ITEMS in js/shop.js (tests/cloud.test.js checks).
create table public.shop_items (id text primary key, type text not null, price integer not null check (price > 0));
insert into public.shop_items (id, type, price) values
  ('graphite','ui',120), ('forge','ui',140), ('summit','ui',130), ('lime','ui',120), ('game-pairs','game',60), ('game-noodle','game',70), ('game-type','game',80),
  ('game-maze','game',90), ('game-tennis','game',80), ('cur-bunny','cursor',50), ('cur-quest','cursor',50), ('cur-comet','cursor',60), ('cur-flame','cursor',40),
  ('cur-hamster','cursor',40), ('buddy-pink','buddy',150), ('buddy-ember','buddy',90), ('buddy-jiren','buddy',180), ('mate-capri','mate',220), ('cur-capri','cursor',60),
  ('ava-capri','avatar',45), ('fr-chubby','frame',40), ('fr-adventure','frame',45), ('fr-golden','frame',45), ('fr-starpath','frame',50), ('fr-rainbow','frame',35),
  ('fr-chiikawa','frame',35), ('fr-hachiware','frame',35), ('fr-usagi','frame',35), ('fr-momonga','frame',35), ('fr-rakko','frame',35), ('fr-berry','frame',55),
  ('fr-cyber','frame',60), ('fr-twintail','frame',60), ('fr-neonbob','frame',55), ('fr-sketch','frame',40), ('ava-cat','avatar',30), ('ava-frog','avatar',30),
  ('ava-ghost','avatar',35), ('ava-bot','avatar',35), ('ava-fox','avatar',40), ('ava-ember','avatar',25), ('pb-sakura','pfbg',60), ('pb-rain','pfbg',60),
  ('pb-aurora','pfbg',70), ('pb-synth','pfbg',70), ('pb-stars','pfbg',50);

create table public.owned_items (
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id text not null references public.shop_items (id) on update cascade,
  at timestamptz not null default now(),
  primary key (user_id, item_id)
);
create table public.medals (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null check (id = any (private.medal_ids())),
  at timestamptz not null default now(),
  primary key (user_id, id)
);
-- Every applied event id: a retried request is recognised and never pays twice. n = what it changed (audit trail).
create table public.events (
  user_id uuid not null references auth.users (id) on delete cascade,
  id uuid not null,
  k text not null,
  n integer not null default 0,
  at timestamptz not null default now(),
  primary key (user_id, id)
);
create index events_at on public.events (user_id, at);
-- Points paid per to-do, so uncrossing takes back exactly that and a task never pays twice.
create table public.todo_paid (
  user_id uuid not null references auth.users (id) on delete cascade,
  task text not null,
  pts smallint not null,
  primary key (user_id, task)
);
create table public.feedback (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete set null,
  kind text not null check (kind in ('bug', 'idea', 'complaint', 'other')),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index feedback_user on public.feedback (user_id, created_at);
-- Settings the app reads at start (change them here, no app update needed).
create table public.app_config (key text primary key, value text not null);
insert into public.app_config (key, value) values ('feedback_email', 'bima.artiono@gmail.com');

alter table public.shop_items enable row level security;
alter table public.owned_items enable row level security;
alter table public.medals enable row level security;
alter table public.events enable row level security;
alter table public.todo_paid enable row level security;
alter table public.feedback enable row level security;
alter table public.app_config enable row level security;
create policy "read shop" on public.shop_items for select to authenticated using (true);
create policy "own items" on public.owned_items for select to authenticated using ((select auth.uid()) = user_id);
create policy "own medals" on public.medals for select to authenticated using ((select auth.uid()) = user_id);
create policy "read config" on public.app_config for select to anon, authenticated using (true);
-- events, todo_paid, feedback: no policies and no grants; only the functions below touch them.
grant select on public.shop_items, public.owned_items, public.medals to authenticated;
grant select on public.app_config to anon, authenticated;
grant update (country, region, look, archetype) on public.profiles to authenticated; -- name was granted in the base schema; role and tz never

-- ---------- profile rules ----------
-- Tidies name and region, and checks every worn cosmetic is owned (titles: medals won; banners: the fixed set).
create function private.tidy_profile() returns trigger language plpgsql security definer set search_path = '' as $$
declare k text; v text;
begin
  new.name := left(btrim(regexp_replace(new.name, '\s+', ' ', 'g')), 60);
  new.region := nullif(initcap(btrim(regexp_replace(coalesce(new.region, ''), '\s+', ' ', 'g'))), '');
  if new.look is distinct from old.look then
    for k, v in select * from jsonb_each_text(new.look) loop
      if v = '' then continue;
      elsif k in ('avatar', 'frame', 'pfbg', 'cursor', 'buddy', 'mate') then
        if not exists (select 1 from public.owned_items o join public.shop_items s on s.id = o.item_id where o.user_id = new.id and o.item_id = v and s.type = k) then raise exception 'not_owned'; end if;
      elsif k = 'title' then
        if not exists (select 1 from public.medals m where m.user_id = new.id and m.id = v) then raise exception 'not_owned'; end if;
      elsif k = 'banner' then
        if v not in ('dawn', 'mint', 'dusk', 'stars', 'ember', 'candy') then raise exception 'bad_look'; end if;
      else raise exception 'bad_look';
      end if;
    end loop;
  end if;
  return new;
end $$;
create trigger profiles_tidy before update on public.profiles for each row execute function private.tidy_profile();

-- Signup: profile (name and Google picture from the sign-in), stats row, and the owner role for the owner's Google account.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name, avatar_url, role) values (
    new.id,
    left(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')), 60),
    private.google_pic(new.raw_user_meta_data ->> 'avatar_url'),
    case when private.is_owner(new.email, new.raw_app_meta_data, new.email_confirmed_at) then 'owner' else 'user' end);
  insert into public.user_stats (user_id) values (new.id);
  return new;
end $$;
-- An address confirmed after signup can still be the owner's.
create function private.owner_on_confirm() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if private.is_owner(new.email, new.raw_app_meta_data, new.email_confirmed_at) then update public.profiles set role = 'owner' where id = new.id and role <> 'owner'; end if;
  return new;
end $$;
create trigger on_auth_user_confirmed after update of email_confirmed_at on auth.users for each row execute function private.owner_on_confirm();

-- ---------- state ----------
create function private.today(uid uuid) returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'utc' + make_interval(mins => p.tz))::date from public.profiles p where p.id = uid $$;
create function private.medal_map(uid uuid) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_object_agg(m.id, (extract(epoch from m.at) * 1000)::bigint), '{}') from public.medals m where m.user_id = uid $$;
-- What the app shows: the server's numbers replace the app's own after every call.
create function private.state(uid uuid) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'pts', s.pts, 'pts_total', s.pts_total, 'xp', s.xp, 'study_min', s.study_min,
    'streak', case when s.last_day >= private.today(uid) - 1 then s.streak else 0 end,
    'gift', s.gift, 'imported', s.imported, 'role', p.role, 'name', p.name, 'country', p.country, 'region', p.region,
    'avatar_url', p.avatar_url, 'look', p.look, 'joined', p.created_at, 'medals', private.medal_map(uid),
    'owned', coalesce((select jsonb_object_agg(o.item_id, (extract(epoch from o.at) * 1000)::bigint) from public.owned_items o where o.user_id = uid), '{}'))
  from public.user_stats s join public.profiles p on p.id = s.user_id where s.user_id = uid $$;
-- Medals the server can check from its own numbers; the rest are worth 5 points each at most and are taken on trust.
create function private.medal_ok(m text, s public.user_stats) returns boolean language sql immutable as $$
  select coalesce(m = any (private.medal_ids()), false) and case m
    when 'first' then s.study_min > 0 when 'h1' then s.study_min >= 60 when 'h10' then s.study_min >= 600 when 'lvl5' then s.xp >= 1600 else true end $$;

-- ---------- sync: apply a batch of events, answer with the real numbers ----------
-- Event kinds: todo {task, frog}, untodo {task}, medal {m}, xp {n}, study {min}, jobs, gift. Each has an id (uuid) so retries are free.
-- Caps: 20 to-do points a day, 80 XP per event and 1500 a day, 180 minutes per session and 960 a day, Capri's jobs once a day, the gift once.
create function public.sync(batch jsonb default '[]', tz_min integer default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  s public.user_stats;
  e jsonb; eid uuid; k text; dp integer; amt integer; paid integer; d date; hr integer;
  denied jsonb := '[]';
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if jsonb_typeof(batch) is distinct from 'array' or jsonb_array_length(batch) > 50 then raise exception 'bad_events'; end if;
  if tz_min between -720 and 840 then update public.profiles p set tz = tz_min where p.id = uid and p.tz <> tz_min; end if;
  select * into s from public.user_stats u where u.user_id = uid for update;
  d := greatest(private.today(uid), s.day); -- the day only moves forward, so switching time zones cannot reset the daily caps
  hr := extract(hour from now() at time zone 'utc' + make_interval(mins => (select p.tz from public.profiles p where p.id = uid)));
  if s.day is distinct from d then s.day := d; s.day_todo := 0; s.day_xp := 0; s.day_min := 0; s.day_jobs := false; end if;

  for e in select value from jsonb_array_elements(batch) loop
    dp := 0; amt := 0; paid := null;
    if jsonb_typeof(e) <> 'object' or coalesce(e ->> 'id', '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then continue; end if;
    eid := (e ->> 'id')::uuid; k := e ->> 'k';
    if k is null or k not in ('todo', 'untodo', 'medal', 'xp', 'study', 'jobs', 'gift') then continue; end if;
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
    end case;

    s.pts := greatest(0, s.pts + dp);
    s.pts_total := greatest(0, s.pts_total + dp);
    if dp <> 0 or amt <> 0 then update public.events v set n = case when dp <> 0 then dp else amt end where v.user_id = uid and v.id = eid; end if;
  end loop;

  update public.user_stats u set xp = s.xp, pts = s.pts, pts_total = s.pts_total, study_min = s.study_min, streak = s.streak, last_day = s.last_day,
    day = s.day, day_todo = s.day_todo, day_xp = s.day_xp, day_min = s.day_min, day_jobs = s.day_jobs, gift = s.gift
  where u.user_id = uid;
  if random() < 0.05 then delete from public.events v where v.user_id = uid and v.at < now() - interval '45 days'; end if; -- keep the table small
  return private.state(uid) || jsonb_build_object('denied', denied);
end $$;

-- ---------- buy: one atomic step. Errors: not_enough, owned, unknown_item. The same req id retried never charges twice. ----------
create function public.buy(item text, req uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); cost integer; bal integer;
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if req is null then raise exception 'bad_request'; end if;
  insert into public.events (user_id, id, k) values (uid, req, 'buy') on conflict do nothing;
  if not found then return private.state(uid) || '{"ok": true}'; end if; -- a retry of a buy that went through
  select si.price into cost from public.shop_items si where si.id = item;
  if cost is null then raise exception 'unknown_item'; end if;
  if exists (select 1 from public.owned_items o where o.user_id = uid and o.item_id = item) then raise exception 'owned'; end if;
  update public.user_stats u set pts = u.pts - cost where u.user_id = uid and u.pts >= cost returning u.pts into bal;
  if bal is null then raise exception 'not_enough'; end if;
  insert into public.owned_items (user_id, item_id) values (uid, item);
  update public.events v set n = -cost where v.user_id = uid and v.id = req;
  return private.state(uid) || '{"ok": true}';
end $$;

-- ---------- import: progress from before accounts, once, capped (500 points, 5000 XP, 100 h, items worth 1000) ----------
create function public.import_local(p_pts integer, p_xp integer, p_min integer, p_medals text[], p_owned text[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); add_pts integer := least(greatest(coalesce(p_pts, 0), 0), 500);
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  update public.user_stats u set imported = true, pts = u.pts + add_pts, pts_total = u.pts_total + add_pts,
    xp = u.xp + least(greatest(coalesce(p_xp, 0), 0), 5000), study_min = u.study_min + least(greatest(coalesce(p_min, 0), 0), 6000)
  where u.user_id = uid and not u.imported;
  if found then
    insert into public.medals (user_id, id) select uid, x from unnest(p_medals[1:40]) x where x = any (private.medal_ids()) on conflict do nothing;
    insert into public.owned_items (user_id, item_id)
      select uid, c.id from (select si.id, sum(si.price) over (order by si.price, si.id) as run from public.shop_items si where si.id = any (p_owned[1:100])) c
      where c.run <= 1000 on conflict do nothing;
  end if;
  return private.state(uid);
end $$;

-- ---------- leaderboards: ranked by points ever earned, then focus time ----------
-- scope: global | national (same country) | regional (same country and region). Top `lim` plus the caller's own row.
create function public.leaderboard(scope text default 'global', lim integer default 100) returns jsonb
language sql stable security definer set search_path = '' as $$
  with me as (select p.country, p.region from public.profiles p where p.id = auth.uid()),
  board as (
    select p.id, p.name, p.avatar_url, p.look, p.role, p.country, p.region, p.created_at, s.pts_total, s.study_min, s.xp,
      row_number() over (order by s.pts_total desc, s.study_min desc, p.created_at) as grank
    from public.profiles p join public.user_stats s on s.user_id = p.id),
  scoped as (
    select b.*, row_number() over (order by b.pts_total desc, b.study_min desc, b.created_at) as place
    from board b, me
    where scope = 'global' or (scope = 'national' and b.country = me.country) or (scope = 'regional' and b.country = me.country and b.region = me.region))
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'avatar_url', avatar_url, 'look', look, 'role', role, 'country', country, 'region', region,
    'joined', created_at, 'pts', pts_total, 'study_min', study_min, 'xp', xp, 'grank', grank, 'place', place) order by place), '[]')
  from scoped where place <= least(greatest(lim, 1), 200) or id = auth.uid() $$;

-- One player's public card (no email, no spendable balance).
create function public.player(pid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'name', p.name, 'avatar_url', p.avatar_url, 'look', p.look, 'role', p.role, 'country', p.country, 'region', p.region,
    'archetype', p.archetype, 'joined', p.created_at, 'xp', s.xp, 'pts', s.pts_total, 'study_min', s.study_min,
    'streak', case when s.last_day >= private.today(p.id) - 1 then s.streak else 0 end, 'medals', private.medal_map(p.id),
    'grank', (select r.n from (select s2.user_id, row_number() over (order by s2.pts_total desc, s2.study_min desc, p2.created_at) as n
                                 from public.user_stats s2 join public.profiles p2 on p2.id = s2.user_id) r where r.user_id = p.id))
  from public.profiles p join public.user_stats s on s.user_id = p.id
  where p.id = pid and auth.uid() is not null $$;

-- ---------- developer tools (dev and owner roles only) ----------
create function public.dev_grant(kind text, arg text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not exists (select 1 from public.profiles p where p.id = uid and p.role in ('dev', 'owner')) then raise exception 'forbidden'; end if;
  if kind = 'pts' then update public.user_stats u set pts = u.pts + 1000 where u.user_id = uid; -- spendable only: the leaderboard counts earned points
  elsif kind = 'xp' then update public.user_stats u set xp = u.xp + least(greatest(private.int(arg), 0), 100000) where u.user_id = uid;
  elsif kind = 'own' then insert into public.owned_items (user_id, item_id) select uid, si.id from public.shop_items si where si.id = arg on conflict do nothing;
  elsif kind = 'unown' then update public.profiles p set look = '{}' where p.id = uid; delete from public.owned_items o where o.user_id = uid;
  else raise exception 'bad_request';
  end if;
  return private.state(uid);
end $$;

-- ---------- feedback: 5 notes a day per player; read them in the dashboard (table public.feedback) ----------
create function public.send_feedback(p_kind text, p_body text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); txt text := btrim(coalesce(p_body, ''));
begin
  if uid is null then raise exception 'not_signed_in'; end if;
  if txt = '' or char_length(txt) > 2000 or p_kind is null or p_kind not in ('bug', 'idea', 'complaint', 'other') then raise exception 'bad_feedback'; end if;
  if (select count(*) from public.feedback f where f.user_id = uid and f.created_at > now() - interval '1 day') >= 5 then raise exception 'too_many'; end if;
  insert into public.feedback (user_id, kind, body) values (uid, p_kind, txt);
  return '{"ok": true}';
end $$;

-- ---------- who may call what ----------
revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.sync(jsonb, integer), public.buy(text, uuid), public.import_local(integer, integer, integer, text[], text[]),
  public.leaderboard(text, integer), public.player(uuid), public.dev_grant(text, text), public.send_feedback(text, text) from public, anon;
grant execute on function public.sync(jsonb, integer), public.buy(text, uuid), public.import_local(integer, integer, integer, text[], text[]),
  public.leaderboard(text, integer), public.player(uuid), public.dev_grant(text, text), public.send_feedback(text, text) to authenticated;
