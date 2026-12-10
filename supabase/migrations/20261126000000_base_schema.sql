-- Tempo base schema: one profile + one stats row per auth user, owner-only access.
-- Leaderboard (public read of xp/streak) and server-side point validation come later.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 60),
  created_at timestamptz not null default now()
);

-- Synced copy of the local S.xp / S.pts / streak; updated_at drives last-write-wins sync.
create table public.user_stats (
  user_id uuid primary key references auth.users (id) on delete cascade,
  xp integer not null default 0 check (xp >= 0),
  pts integer not null default 0 check (pts >= 0),
  streak integer not null default 0 check (streak >= 0),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.user_stats enable row level security;

create policy "own profile read" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "own profile update" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "own stats read" on public.user_stats for select to authenticated using ((select auth.uid()) = user_id);
create policy "own stats update" on public.user_stats for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
-- No insert/delete policies: rows are made by the signup trigger and removed by the auth.users cascade.

-- This project does not auto-grant table access. Logged-in users only; column grants keep ids and timestamps read-only. anon gets nothing.
grant select on public.profiles, public.user_stats to authenticated;
grant update (name) on public.profiles to authenticated;
grant update (xp, pts, streak) on public.user_stats to authenticated;

create function public.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger user_stats_touch before update on public.user_stats for each row execute function public.touch_updated_at();

create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name) values (new.id, left(coalesce(new.raw_user_meta_data ->> 'name', ''), 60));
  insert into public.user_stats (user_id) values (new.id);
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
