-- Platform staff (your team): a separate, account-independent role with full cross-account access.
ALTER TABLE users ADD COLUMN is_platform_admin BOOLEAN NOT NULL DEFAULT false;

-- Align stored plan values with the two plans the product actually offers (FREE / PRO).
UPDATE accounts SET plan = 'FREE' WHERE plan = 'STARTER';
ALTER TABLE accounts ALTER COLUMN plan SET DEFAULT 'FREE';
