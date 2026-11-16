-- Публичная витрина: магазин показывается покупателям только если владелец сам это включил.
-- Поэтому public_visible по умолчанию false — данные работающих магазинов наружу не уходят.
ALTER TABLE stores ADD COLUMN phone VARCHAR(32);
ALTER TABLE stores ADD COLUMN latitude NUMERIC(9, 6);
ALTER TABLE stores ADD COLUMN longitude NUMERIC(9, 6);
ALTER TABLE stores ADD COLUMN opens_at TIME;
ALTER TABLE stores ADD COLUMN closes_at TIME;
ALTER TABLE stores ADD COLUMN temporarily_closed BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE stores ADD COLUMN public_visible BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX idx_stores_public ON stores (public_visible, status);
