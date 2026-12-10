-- Rate limit for sync(): at most 3000 events per player per day (normal use is a few hundred). Same function as tempo_core
-- otherwise; grants carry over with create or replace.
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
