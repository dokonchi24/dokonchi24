-- ADMIN was a confusing name for an account-level role (it sounded like platform staff).
-- Renamed to MANAGER: a trusted employee the account owner can promote, scoped to their own account only.
UPDATE memberships SET role = 'MANAGER' WHERE role = 'ADMIN';
