-- Experiment pack: the Experiment tab's compilers and geometry engine are a download for Scholar plans instead of part of the app.
-- The files sit in a private bucket with no policies: only the 'experiment' edge function (service role) reads or signs them.
insert into storage.buckets (id, name, public, file_size_limit) values ('experiment', 'experiment', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = 52428800;

-- The signed-in user's effective plan (same rule as ai_spend: a set plan, else devs get scholar, else app_config ai_default_plan).
-- The app shows the Experiment tab only for 'scholar'; the edge function checks the plan again before any download.
create function public.my_plan() returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select q.plan from private.ai_quota q where q.user_id = auth.uid()),
    case when (select p.role from public.profiles p where p.id = auth.uid()) = 'dev' then 'scholar' end,
    (select c.value from public.app_config c where c.key = 'ai_default_plan'), 'free')
  where auth.uid() is not null $$;
revoke all on function public.my_plan() from public, anon;
grant execute on function public.my_plan() to authenticated;

-- The packing tool's one-time upload key ('xp_upload_key' in Vault, added by hand before an upload and deleted after it).
create function public.xp_upload_key() returns text language sql stable security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'xp_upload_key' limit 1 $$;
revoke all on function public.xp_upload_key() from public, anon, authenticated;
grant execute on function public.xp_upload_key() to service_role;

-- The key is spent as soon as it has signed one set of upload links (the 'experiment' function calls this right after).
create function public.xp_upload_key_burn() returns boolean language sql security definer set search_path = '' as $
  delete from vault.secrets where name = 'xp_upload_key';
  select true $;
revoke all on function public.xp_upload_key_burn() from public, anon, authenticated;
grant execute on function public.xp_upload_key_burn() to service_role;
