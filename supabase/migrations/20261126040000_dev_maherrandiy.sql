-- Developer role for maherrandiy@gmail.com (asked by the owner). Roles are only ever set here, never by the app.
-- To add another dev later: the same update with their Google address, after they have signed in once.
update public.profiles p set role = 'dev' from auth.users u where u.id = p.id and lower(u.email) = 'maherrandiy@gmail.com' and u.raw_app_meta_data ->> 'provider' = 'google' and p.role = 'user';
