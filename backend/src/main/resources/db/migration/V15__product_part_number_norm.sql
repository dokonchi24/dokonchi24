-- Нормализованный артикул детали под поиск в движке AUTO_PARTS.
-- Та же логика, что PartNumber.normalize: только [0-9A-Za-z], нижний регистр.
-- Nullable: GROCERY артикулы не заполняет.
ALTER TABLE products ADD COLUMN part_number_norm VARCHAR(64);

UPDATE products
SET part_number_norm = NULLIF(lower(regexp_replace(part_number, '[^0-9A-Za-z]', '', 'g')), '')
WHERE part_number IS NOT NULL;

CREATE INDEX idx_products_part_number_norm ON products (account_id, store_id, part_number_norm);
