-- Доставка: покупатель с витрины заказывает товары магазина, магазин видит заказ у себя.
-- Покупатель без аккаунта — он оставляет имя, телефон и адрес, этого хватает, чтобы привезти.
CREATE TABLE delivery_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id),
  store_id UUID NOT NULL REFERENCES stores(id),
  status VARCHAR(32) NOT NULL DEFAULT 'NEW',
  buyer_name VARCHAR(200) NOT NULL,
  buyer_phone VARCHAR(40) NOT NULL,
  address VARCHAR(500) NOT NULL,
  note TEXT,
  latitude NUMERIC(10, 7),
  longitude NUMERIC(10, 7),
  total_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
  cancel_reason VARCHAR(255),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Цена и название сохраняются снимком: правка товара потом не переписывает уже принятый заказ.
CREATE TABLE delivery_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES delivery_orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id),
  name_snapshot VARCHAR(255) NOT NULL,
  barcode_snapshot VARCHAR(64),
  quantity NUMERIC(14, 3) NOT NULL,
  price NUMERIC(14, 2) NOT NULL,
  CHECK (quantity > 0)
);

CREATE INDEX idx_delivery_orders_store_status ON delivery_orders(account_id, store_id, status, created_at DESC);
CREATE INDEX idx_delivery_orders_phone ON delivery_orders(buyer_phone, created_at DESC);
CREATE INDEX idx_delivery_order_items_order ON delivery_order_items(order_id);
