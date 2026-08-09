-- POS performance for large catalogues:
-- - products without a manufacturer barcode are valid;
-- - selected products can be pinned to the initial POS screen;
-- - every product has an inventory row, so it can be returned by POS catalogue queries.

alter table products add column quick_access boolean not null default false;

update products
set barcode = null
where btrim(barcode) = '';

update products
set quick_access = true
where barcode is null;

alter table products alter column barcode drop not null;
alter table sale_items alter column barcode_snapshot drop not null;

alter table products drop constraint if exists products_account_id_store_id_barcode_key;

create unique index products_account_store_barcode_unique
  on products (account_id, store_id, barcode)
  where barcode is not null;

create index idx_products_quick_access
  on products (account_id, store_id, is_active, quick_access, name);

create index idx_products_catalog
  on products (account_id, store_id, is_active, name);

insert into inventory (account_id, store_id, product_id, quantity)
select p.account_id, p.store_id, p.id, 0
from products p
where not exists (
  select 1 from inventory i where i.store_id = p.store_id and i.product_id = p.id
);
