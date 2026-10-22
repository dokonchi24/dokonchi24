-- Связь возвратного документа с исходным чеком. Без неё частичный возврат не с чем сводить:
-- исходный чек уходит в PARTIALLY_RETURNED, а возврат живёт сам по себе.
ALTER TABLE sales ADD COLUMN original_sale_id UUID REFERENCES sales(id);

CREATE INDEX idx_sales_original_sale ON sales(original_sale_id);
