-- The study survey, notes and topics follow the Google account, so signing in on a new PC (or after the PC lost its saved data)
-- brings them back instead of asking for the survey again. One row per item; the server stamps every write (upd, in ms) and a
-- device pulls what changed since the newest stamp it has seen. Deleting an item leaves a row with del = true, so other devices
-- delete it too. Each account may keep at most 5000 items and 50 MB here (private.sync_use counts both).
create table public.sync_items (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('profile', 'note', 'topic')),
  id text not null check (length(id) between 1 and 64),
  data jsonb,
  del boolean not null default false,
  upd bigint not null default 0,
  primary key (user_id, kind, id),
  check (del or data is not null),
  check (octet_length(data::text) <= 400000)
);
create index sync_items_pull on public.sync_items (user_id, upd);
alter table public.sync_items enable row level security;
create policy "own sync read" on public.sync_items for select to authenticated using ((select auth.uid()) = user_id);
create policy "own sync insert" on public.sync_items for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own sync update" on public.sync_items for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.sync_items from anon, authenticated;
grant select, insert, update on public.sync_items to authenticated;

create table private.sync_use (
  user_id uuid primary key references auth.users on delete cascade,
  bytes bigint not null default 0,
  items integer not null default 0
);

-- Before a write: stamp it, drop the data of a deleted item, and refuse what would pass the account's limits.
create function private.sync_before() returns trigger language plpgsql security definer set search_path = '' as $$
declare u private.sync_use; old_bytes bigint := 0;
begin
  new.upd := (extract(epoch from clock_timestamp()) * 1000)::bigint;
  if new.del then new.data := null; end if;
  select * into u from private.sync_use where user_id = new.user_id;
  if tg_op = 'UPDATE' then old_bytes := coalesce(octet_length(old.data::text), 0); end if;
  if coalesce(u.bytes, 0) - old_bytes + coalesce(octet_length(new.data::text), 0) > 50000000
     or (tg_op = 'INSERT' and coalesce(u.items, 0) >= 5000
         and not exists (select 1 from public.sync_items s where s.user_id = new.user_id and s.kind = new.kind and s.id = new.id)) then
    raise exception 'sync_full' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- After a write: keep the account's totals. An upsert that hits an existing row runs as an update, so nothing counts twice.
create function private.sync_after() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into private.sync_use as s (user_id, bytes, items)
  values (new.user_id,
          coalesce(octet_length(new.data::text), 0) - case when tg_op = 'UPDATE' then coalesce(octet_length(old.data::text), 0) else 0 end,
          case when tg_op = 'INSERT' then 1 else 0 end)
  on conflict (user_id) do update set bytes = s.bytes + excluded.bytes, items = s.items + excluded.items;
  return null;
end $$;
revoke all on function private.sync_before(), private.sync_after() from public, anon, authenticated;

create trigger sync_before before insert or update on public.sync_items for each row execute function private.sync_before();
create trigger sync_after after insert or update on public.sync_items for each row execute function private.sync_after();
