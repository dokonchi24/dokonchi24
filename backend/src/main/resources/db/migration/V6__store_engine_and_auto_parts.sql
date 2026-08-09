-- Движки магазинов: GROCERY (текущий), AUTO_PARTS, COFFEE, BOOKS.
-- Каждый магазин работает на одном движке; выбирается при создании.
alter table stores add column engine varchar(32) not null default 'GROCERY';

-- Поля каталога для движка автозапчастей (nullable — GROCERY их не использует)
alter table products add column brand varchar(64);
alter table products add column part_number varchar(64);   -- артикул производителя
alter table products add column fitment varchar(255);      -- применимость: марка/модель/годы
alter table products add column shelf varchar(32);         -- место хранения: стеллаж/полка

-- Кросс-номера (аналоги): поиск детали по любому из взаимозаменяемых артикулов.
-- number_norm — нормализованный номер (lower, без пробелов/дефисов) под индекс.
create table part_numbers (
  id uuid primary key,
  product_id uuid not null references products(id) on delete cascade,
  number_raw varchar(64) not null,
  number_norm varchar(64) not null,
  created_at timestamp with time zone not null default now()
);

create index idx_part_numbers_norm on part_numbers (number_norm);
create index idx_part_numbers_product on part_numbers (product_id);
