-- Подписка PRO теперь имеет срок. NULL = бессрочно (так остаются все аккаунты,
-- переведённые на PRO до этой миграции — понижать их задним числом нельзя).
ALTER TABLE accounts ADD COLUMN paid_until DATE;

CREATE INDEX idx_accounts_plan_paid_until ON accounts(plan, paid_until);
