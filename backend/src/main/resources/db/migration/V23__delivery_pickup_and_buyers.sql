-- ТЗ Do'konchi: самовывоз наряду с доставкой, отдельная стоимость доставки и аккаунт покупателя.

-- 1. Настройки выдачи у магазина. Тариф — фиксированный за магазин: зона и правило расчёта
-- в ТЗ оставлены открытыми, поэтому берём самое простое, что покрывает пример из таблицы.
ALTER TABLE stores ADD COLUMN delivery_enabled BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE stores ADD COLUMN pickup_enabled BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE stores ADD COLUMN delivery_fee NUMERIC(14, 2) NOT NULL DEFAULT 0;
-- NULL — бесплатной доставки от суммы нет.
ALTER TABLE stores ADD COLUMN free_delivery_from NUMERIC(14, 2);
-- NULL — зона не ограничена; иначе заказ дальше радиуса не принимается.
ALTER TABLE stores ADD COLUMN delivery_radius_km NUMERIC(6, 2);

-- 2. Покупатель приложения. Глобальный, не привязан к account: один человек покупает
-- в магазинах разных владельцев, поэтому телефон уникален во всей системе.
CREATE TABLE app_buyers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name VARCHAR(120) NOT NULL,
  last_name VARCHAR(120),
  phone VARCHAR(32) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Заказ: самовывоз или доставка, суммы разложены на товары и доставку.
ALTER TABLE delivery_orders ADD COLUMN fulfillment VARCHAR(16) NOT NULL DEFAULT 'DELIVERY';
ALTER TABLE delivery_orders ADD COLUMN items_amount NUMERIC(14, 2) NOT NULL DEFAULT 0;
ALTER TABLE delivery_orders ADD COLUMN delivery_fee NUMERIC(14, 2) NOT NULL DEFAULT 0;
ALTER TABLE delivery_orders ADD COLUMN buyer_id UUID REFERENCES app_buyers(id);

-- У самовывоза адреса нет — покупатель забирает сам.
ALTER TABLE delivery_orders ALTER COLUMN address DROP NOT NULL;

-- Старые заказы: доставка без отдельного тарифа, вся сумма — товары.
UPDATE delivery_orders SET items_amount = total_amount WHERE items_amount = 0;

CREATE INDEX idx_delivery_orders_buyer ON delivery_orders(buyer_id, created_at DESC);
