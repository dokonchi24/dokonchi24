CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id),
  full_name VARCHAR(180) NOT NULL,
  phone VARCHAR(32) NOT NULL,
  notes TEXT,
  sms_consent BOOLEAN NOT NULL DEFAULT false,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (account_id, phone)
);

ALTER TABLE sales ADD COLUMN paid_amount NUMERIC(14, 2);
UPDATE sales SET paid_amount = total WHERE paid_amount IS NULL;
ALTER TABLE sales ALTER COLUMN paid_amount SET NOT NULL;
ALTER TABLE sales ALTER COLUMN paid_amount SET DEFAULT 0;

CREATE TABLE debts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id),
  store_id UUID NOT NULL REFERENCES stores(id),
  customer_id UUID NOT NULL REFERENCES customers(id),
  sale_id UUID NOT NULL REFERENCES sales(id),
  principal_amount NUMERIC(14, 2) NOT NULL,
  paid_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
  due_date DATE NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (sale_id),
  CHECK (principal_amount > 0),
  CHECK (paid_amount >= 0 AND paid_amount <= principal_amount)
);

CREATE TABLE debt_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id),
  store_id UUID NOT NULL REFERENCES stores(id),
  debt_id UUID NOT NULL REFERENCES debts(id),
  amount NUMERIC(14, 2) NOT NULL,
  payment_method VARCHAR(32) NOT NULL,
  initial_payment BOOLEAN NOT NULL DEFAULT false,
  created_by_user_id UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (amount > 0)
);

CREATE INDEX idx_customers_account_name ON customers(account_id, full_name);
CREATE INDEX idx_debts_store_status_due ON debts(account_id, store_id, status, due_date);
CREATE INDEX idx_debts_customer ON debts(customer_id, created_at);
CREATE INDEX idx_debt_payments_debt_created ON debt_payments(debt_id, created_at);

CREATE TABLE debt_reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id),
  store_id UUID NOT NULL REFERENCES stores(id),
  debt_id UUID NOT NULL REFERENCES debts(id),
  reminder_type VARCHAR(32) NOT NULL,
  channel VARCHAR(16) NOT NULL,
  status VARCHAR(16) NOT NULL,
  error_message VARCHAR(500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  sent_at TIMESTAMPTZ,
  UNIQUE (debt_id, reminder_type, channel)
);

CREATE INDEX idx_debt_reminders_store_created ON debt_reminders(account_id, store_id, created_at);
