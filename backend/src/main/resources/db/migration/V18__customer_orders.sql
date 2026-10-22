-- Заказ детали под клиента (движок AUTO_PARTS): половина оборота — то, чего нет на полке.
CREATE TABLE customer_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id),
  store_id UUID NOT NULL REFERENCES stores(id),
  customer_id UUID NOT NULL REFERENCES customers(id),
  created_by_user_id UUID REFERENCES users(id),
  status VARCHAR(32) NOT NULL DEFAULT 'NEW',
  total_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
  prepaid_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
  expected_date DATE,
  note TEXT,
  sale_id UUID REFERENCES sales(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (prepaid_amount >= 0)
);

-- product_id нуллабельный: заказать могут деталь, которой ещё нет в каталоге.
CREATE TABLE customer_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES customer_orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES products(id),
  part_number_raw VARCHAR(64),
  brand VARCHAR(64),
  name_snapshot VARCHAR(255) NOT NULL,
  quantity NUMERIC(14, 3) NOT NULL,
  price NUMERIC(14, 2) NOT NULL,
  purchase_price NUMERIC(14, 2),
  CHECK (quantity > 0)
);

CREATE INDEX idx_customer_orders_store_status ON customer_orders(account_id, store_id, status);
CREATE INDEX idx_customer_orders_customer ON customer_orders(customer_id, created_at);
CREATE INDEX idx_customer_order_items_order ON customer_order_items(order_id);
