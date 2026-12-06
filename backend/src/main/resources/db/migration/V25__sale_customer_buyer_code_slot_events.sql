-- Петля «покупка → чек в телефоне»: продажа знает своего покупателя,
-- у покупателя есть код для сканера, а показы карточки слота считаются.

-- 1. Покупатель у продажи. Нуллабельный: обычная продажа у прилавка идёт
-- без покупателя и должна идти дальше так же. Customer привязан к account,
-- а не к store — один человек покупает во всех магазинах аккаунта.
ALTER TABLE sales ADD COLUMN customer_id UUID REFERENCES customers(id);
CREATE INDEX idx_sales_customer ON sales(customer_id, created_at DESC);

-- 2. Код покупателя для обычного сканера штрих-кодов на прилавке.
-- Нуллабельный: код выдаётся при первом входе в приложение, у записей,
-- созданных до этой миграции, его нет, пока человек не зайдёт снова.
ALTER TABLE app_buyers ADD COLUMN code VARCHAR(16);
CREATE UNIQUE INDEX uq_app_buyers_code ON app_buyers(code);

-- 3. Показы и нажатия карточки слота. Это единственное место, по которому можно
-- честно понять, что возвращает людей в приложение, поэтому таблица отдельная,
-- а не счётчик в app_buyers.
CREATE TABLE slot_card_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id UUID NOT NULL REFERENCES app_buyers(id),
  store_id UUID NOT NULL REFERENCES stores(id),
  card_type VARCHAR(32) NOT NULL,
  -- повод, а не карточка: пока он тот же, повторные открытия приложения
  -- не плодят новые строки и «показана/нажата» остаётся осмысленной
  card_key VARCHAR(64) NOT NULL,
  shown_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  clicked_at TIMESTAMPTZ
);

CREATE INDEX idx_slot_card_events_buyer ON slot_card_events(buyer_id, card_key, shown_at DESC);
CREATE INDEX idx_slot_card_events_type ON slot_card_events(card_type, shown_at DESC);
