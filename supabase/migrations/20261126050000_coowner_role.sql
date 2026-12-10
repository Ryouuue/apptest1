-- Co-owner role (title "Co-owner" + Developer, developer panel) for maherrandiy@gmail.com, asked by the owner.
alter table public.profiles drop constraint profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('user', 'dev', 'coowner', 'owner'));
-- dev_grant: same as tempo_core, co-owners allowed too.
create or replace function public.dev_grant(kind text, arg text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not exists (select 1 from public.profiles p where p.id = uid and p.role in ('dev', 'coowner', 'owner')) then raise exception 'forbidden'; end if;
  if kind = 'pts' then update public.user_stats u set pts = u.pts + 1000 where u.user_id = uid; -- spendable only: the leaderboard counts earned points
  elsif kind = 'xp' then update public.user_stats u set xp = u.xp + least(greatest(private.int(arg), 0), 100000) where u.user_id = uid;
  elsif kind = 'own' then insert into public.owned_items (user_id, item_id) select uid, si.id from public.shop_items si where si.id = arg on conflict do nothing;
  elsif kind = 'unown' then update public.profiles p set look = '{}' where p.id = uid; delete from public.owned_items o where o.user_id = uid;
  else raise exception 'bad_request';
  end if;
  return private.state(uid);
end $$;
update public.profiles p set role = 'coowner' from auth.users u where u.id = p.id and lower(u.email) = 'maherrandiy@gmail.com' and u.raw_app_meta_data ->> 'provider' = 'google';
