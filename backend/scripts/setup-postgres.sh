#!/usr/bin/env bash
set -euo pipefail

DB_NAME="${DB_NAME:-pos_saas}"
DB_USER="${DB_USER:-pos_saas}"
DB_PASSWORD="${DB_PASSWORD:-pos_saas}"
ADMIN_DB="${ADMIN_DB:-postgres}"

echo "Creating PostgreSQL role and database if needed..."

psql -d "$ADMIN_DB" -v ON_ERROR_STOP=1 <<SQL
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '${DB_USER}') THEN
    CREATE ROLE ${DB_USER} LOGIN PASSWORD '${DB_PASSWORD}';
  ELSE
    ALTER ROLE ${DB_USER} WITH LOGIN PASSWORD '${DB_PASSWORD}';
  END IF;
END
\$\$;
SQL

if ! psql -d "$ADMIN_DB" -tAc "SELECT 1 FROM pg_database WHERE datname='${DB_NAME}'" | grep -q 1; then
  createdb "$DB_NAME" -O "$DB_USER"
fi

psql -d "$DB_NAME" -v ON_ERROR_STOP=1 -c "GRANT ALL PRIVILEGES ON DATABASE ${DB_NAME} TO ${DB_USER};"

echo "PostgreSQL is ready:"
echo "  database: ${DB_NAME}"
echo "  user:     ${DB_USER}"
