#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8080}"
STAMP="$(date +%s)"
OWNER_EMAIL="owner-${STAMP}@example.com"
OWNER_PASSWORD="change-me-12345"

json_get() {
  python3 -c 'import json,sys; data=json.load(sys.stdin); print(data["'"$1"'"])'
}

json_get_nested() {
  python3 -c 'import json,sys; data=json.load(sys.stdin); cur=data
for key in "'"$1"'".split("."):
    cur = cur[key]
print(cur)'
}

request() {
  local method="$1"
  local url="$2"
  local data="${3:-}"
  if [[ -n "$data" ]]; then
    curl -fsS -X "$method" "$url" -H 'Content-Type: application/json' ${AUTH_HEADER:+-H "$AUTH_HEADER"} -d "$data"
  else
    curl -fsS -X "$method" "$url" ${AUTH_HEADER:+-H "$AUTH_HEADER"}
  fi
}

echo "Checking backend health at ${BASE_URL}..."
curl -fsS "${BASE_URL}/actuator/health" >/dev/null

echo "Registering account..."
REGISTER_RESPONSE="$(request POST "${BASE_URL}/api/auth/register-account" "{
  \"accountName\":\"Demo Retail ${STAMP}\",
  \"storeName\":\"Main Store\",
  \"timezone\":\"Asia/Tashkent\",
  \"ownerName\":\"Owner\",
  \"email\":\"${OWNER_EMAIL}\",
  \"password\":\"${OWNER_PASSWORD}\"
}")"

TOKEN="$(printf '%s' "$REGISTER_RESPONSE" | json_get token)"
ACCOUNT_ID="$(printf '%s' "$REGISTER_RESPONSE" | json_get accountId)"
STORE_ID="$(printf '%s' "$REGISTER_RESPONSE" | json_get storeId)"
AUTH_HEADER="Authorization: Bearer ${TOKEN}"

echo "Creating product..."
PRODUCT_RESPONSE="$(request POST "${BASE_URL}/api/accounts/${ACCOUNT_ID}/stores/${STORE_ID}/products" '{
  "barcode":"478000000001",
  "name":"Test Product",
  "productType":"PIECE",
  "unit":"PCS",
  "purchasePrice":5000,
  "salePrice":7000
}')"
PRODUCT_ID="$(printf '%s' "$PRODUCT_RESPONSE" | json_get id)"

echo "Setting inventory..."
request PUT "${BASE_URL}/api/accounts/${ACCOUNT_ID}/stores/${STORE_ID}/inventory/${PRODUCT_ID}" '{
  "quantity":25,
  "reason":"Initial stock"
}' >/dev/null

echo "Completing sale..."
SALE_RESPONSE="$(request POST "${BASE_URL}/api/accounts/${ACCOUNT_ID}/stores/${STORE_ID}/sales" "{
  \"paymentMethod\":\"CASH\",
  \"discountTotal\":0,
  \"items\":[{\"productId\":\"${PRODUCT_ID}\",\"quantity\":2}]
}")"
SALE_ID="$(printf '%s' "$SALE_RESPONSE" | json_get id)"

echo "Creating expense..."
request POST "${BASE_URL}/api/accounts/${ACCOUNT_ID}/stores/${STORE_ID}/expenses" '{
  "description":"Rent",
  "amount":1000000,
  "category":"Аренда",
  "paymentMethod":"TRANSFER",
  "comment":"Monthly rent"
}' >/dev/null

echo "Fetching analytics..."
ANALYTICS_RESPONSE="$(request GET "${BASE_URL}/api/accounts/${ACCOUNT_ID}/stores/${STORE_ID}/analytics")"
TODAY_REVENUE="$(printf '%s' "$ANALYTICS_RESPONSE" | json_get_nested today.revenue)"
TODAY_CHECKS="$(printf '%s' "$ANALYTICS_RESPONSE" | json_get_nested today.checks)"

echo
echo "E2E completed successfully."
echo "  accountId:     ${ACCOUNT_ID}"
echo "  storeId:       ${STORE_ID}"
echo "  ownerEmail:    ${OWNER_EMAIL}"
echo "  productId:     ${PRODUCT_ID}"
echo "  saleId:        ${SALE_ID}"
echo "  todayRevenue:  ${TODAY_REVENUE}"
echo "  todayChecks:   ${TODAY_CHECKS}"
