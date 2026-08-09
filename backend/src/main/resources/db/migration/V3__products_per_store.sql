-- Products become store-scoped instead of shared across the whole account.
ALTER TABLE products ADD COLUMN store_id UUID REFERENCES stores(id);

-- Backfill: assign every existing product to the account's oldest (first-created) store.
UPDATE products p
SET store_id = (
  SELECT s.id FROM stores s
  WHERE s.account_id = p.account_id
  ORDER BY s.created_at ASC, s.id ASC
  LIMIT 1
)
WHERE p.store_id IS NULL;

ALTER TABLE products ALTER COLUMN store_id SET NOT NULL;

ALTER TABLE products DROP CONSTRAINT products_account_id_barcode_key;
ALTER TABLE products ADD CONSTRAINT products_account_id_store_id_barcode_key UNIQUE (account_id, store_id, barcode);

CREATE INDEX idx_products_account_store ON products(account_id, store_id);
