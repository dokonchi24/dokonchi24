create table ai_usage_records (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references accounts(id),
  store_id uuid not null references stores(id),
  user_id uuid references users(id),
  feature varchar(32) not null,
  model varchar(128) not null,
  status varchar(24) not null,
  error_code varchar(64),
  input_tokens bigint not null default 0,
  output_tokens bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_ai_usage_store_created
  on ai_usage_records (account_id, store_id, created_at desc);

