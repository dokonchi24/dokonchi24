-- Опт-цена для СТО и лимит долга клиента (движок AUTO_PARTS).
-- Всё nullable либо с default: продуктовые магазины эти поля не заполняют.
ALTER TABLE products ADD COLUMN wholesale_price NUMERIC(14, 2);

ALTER TABLE customers ADD COLUMN wholesale BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE customers ADD COLUMN credit_limit NUMERIC(14, 2);
