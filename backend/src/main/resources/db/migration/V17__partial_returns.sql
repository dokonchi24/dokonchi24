-- Частичный возврат: сколько уже возвращено по позиции чека и причина возврата.
-- returned_quantity с default 0 — существующие продажи считаются невозвращёнными.
ALTER TABLE sale_items ADD COLUMN returned_quantity NUMERIC(14, 3) NOT NULL DEFAULT 0;

-- Причина проставляется на возвратном чеке (у исходного их может быть несколько).
ALTER TABLE sales ADD COLUMN return_reason VARCHAR(32);
