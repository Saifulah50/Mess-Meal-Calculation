-- Run AFTER you have signed up in the app. Replace the email with yours.
update public.profiles set role = 'manager' where email = 'your-email@example.com';
-- It must say "1 row affected". Check with:
select email, role from public.profiles;
