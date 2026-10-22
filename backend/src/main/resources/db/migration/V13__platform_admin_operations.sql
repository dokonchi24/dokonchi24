ALTER TABLE users ADD COLUMN active BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE users ADD COLUMN last_login_at TIMESTAMPTZ;

ALTER TABLE stores ADD COLUMN status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE';

CREATE TABLE platform_store_nicknames (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  nickname VARCHAR(120) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (admin_user_id, store_id)
);

CREATE TABLE platform_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_email VARCHAR(255),
  account_id UUID REFERENCES accounts(id) ON DELETE SET NULL,
  store_id UUID REFERENCES stores(id) ON DELETE SET NULL,
  action VARCHAR(64) NOT NULL,
  description VARCHAR(1000) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE platform_billing_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  amount NUMERIC(14, 2) NOT NULL,
  currency VARCHAR(8) NOT NULL DEFAULT 'UZS',
  status VARCHAR(32) NOT NULL,
  note VARCHAR(500),
  paid_at TIMESTAMPTZ,
  created_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE platform_http_errors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  method VARCHAR(16) NOT NULL,
  path VARCHAR(1000) NOT NULL,
  status INTEGER NOT NULL,
  message VARCHAR(2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_platform_audit_created ON platform_audit_logs(created_at DESC);
CREATE INDEX idx_platform_audit_account ON platform_audit_logs(account_id, created_at DESC);
CREATE INDEX idx_platform_billing_account ON platform_billing_records(account_id, created_at DESC);
CREATE INDEX idx_platform_http_errors_created ON platform_http_errors(created_at DESC);
CREATE INDEX idx_stores_account_status ON stores(account_id, status);
