-- Supporting indexes for paged history, analytics and purchase suggestions.
create index idx_inventory_store_quantity
  on inventory (account_id, store_id, quantity, product_id);

create index idx_sales_store_status_created
  on sales (account_id, store_id, status, created_at desc);
