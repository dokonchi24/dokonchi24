-- The platform owner uses the normal email/password login page. AuthService sees this
-- flag and returns an account-independent platform token, which the frontend routes
-- to /platform.
update users
set is_platform_admin = true
where lower(email) = 'dokonchi24@gmail.com';
