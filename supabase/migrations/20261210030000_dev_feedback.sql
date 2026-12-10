-- Developer panel › Feedback: developers read what players sent (newest first, with the sender's name and email so they can
-- answer) and clear the ones they have handled. Everyone else is refused; the table itself still has no policies.
create function public.dev_feedback(lim integer default 100) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'dev') then raise exception 'forbidden'; end if;
  return coalesce((select jsonb_agg(to_jsonb(x) order by x.at desc) from (
    select f.id, f.kind, f.body, f.created_at as at, p.name, u.email
    from public.feedback f left join public.profiles p on p.id = f.user_id left join auth.users u on u.id = f.user_id
    order by f.created_at desc limit least(greatest(lim, 1), 300)) x), '[]');
end $$;

create function public.dev_feedback_done(fid bigint) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'dev') then raise exception 'forbidden'; end if;
  delete from public.feedback f where f.id = fid;
  return found;
end $$;

revoke all on function public.dev_feedback(integer), public.dev_feedback_done(bigint) from public, anon;
grant execute on function public.dev_feedback(integer), public.dev_feedback_done(bigint) to authenticated;
