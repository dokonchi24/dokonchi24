-- Адрес хранения детали: стеллаж → полка → ячейка (движок AUTO_PARTS).
-- products.shelf не трогаем: пока адрес не заполнен, показываем старое текстовое поле.
CREATE TABLE storage_racks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id),
  store_id UUID NOT NULL REFERENCES stores(id),
  code VARCHAR(16) NOT NULL,
  name VARCHAR(64),
  levels SMALLINT NOT NULL,
  cells SMALLINT NOT NULL,
  color VARCHAR(16),
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (levels BETWEEN 1 AND 20),
  CHECK (cells BETWEEN 1 AND 20)
);

-- Код стеллажа уникален в магазине без учёта регистра: «А» и «а» — один стеллаж
CREATE UNIQUE INDEX uq_storage_racks_store_code ON storage_racks (account_id, store_id, lower(code));
CREATE INDEX idx_storage_racks_store_order ON storage_racks (account_id, store_id, sort_order);

ALTER TABLE products ADD COLUMN rack_id UUID REFERENCES storage_racks(id);
ALTER TABLE products ADD COLUMN level SMALLINT;
ALTER TABLE products ADD COLUMN cell SMALLINT;

CREATE INDEX idx_products_location ON products (account_id, store_id, rack_id, level, cell);
