#!/usr/bin/env bash
# Teste de restauracao de um backup do Baixometro.
#
# Sobe um Postgres descartavel, separado da producao, restaura o dump nele e
# confere se as tabelas principais existem. Nunca toca no banco real.
#
# Uso: sudo ./restore-test.sh /var/backups/baixometro/baixometro-AAAAMMDDTHHMMSSZ.dump
#
# Variavel opcional: RESTORE_IMAGE (padrao postgres:16-alpine).
set -euo pipefail

DUMP_FILE="${1:-}"
if [[ -z "$DUMP_FILE" || ! -f "$DUMP_FILE" ]]; then
  echo "Uso: $0 /caminho/baixometro-AAAAMMDDTHHMMSSZ.dump" >&2
  exit 1
fi

IMAGE="${RESTORE_IMAGE:-postgres:16-alpine}"
CONTAINER="baixometro-restore-test-$$"
TEST_DB="restore_test"
TEST_PASSWORD="$(openssl rand -hex 16 2>/dev/null || head -c 16 /dev/urandom | base64 | tr -dc 'a-zA-Z0-9' | head -c 24)"

cleanup() {
  docker rm -f "$CONTAINER" >/dev/null 2>&1 || true
}
trap cleanup EXIT

echo "[restore-test] Subindo ${IMAGE} descartavel (${CONTAINER})"
docker run -d --name "$CONTAINER" \
  -e POSTGRES_PASSWORD="$TEST_PASSWORD" \
  -e POSTGRES_DB="$TEST_DB" \
  "$IMAGE" >/dev/null

echo "[restore-test] Aguardando o Postgres de teste aceitar conexao"
for _ in $(seq 1 30); do
  if docker exec "$CONTAINER" pg_isready -U postgres -d "$TEST_DB" >/dev/null 2>&1; then
    break
  fi
  sleep 1
done
docker exec "$CONTAINER" pg_isready -U postgres -d "$TEST_DB" >/dev/null

echo "[restore-test] Restaurando $(basename "$DUMP_FILE")"
if ! docker exec -i "$CONTAINER" pg_restore -U postgres -d "$TEST_DB" \
  --no-owner --no-privileges --exit-on-error < "$DUMP_FILE"; then
  echo "[restore-test] FALHOU: o dump nao restaurou por completo" >&2
  exit 2
fi

echo "[restore-test] Conferindo tabelas e contagens"
docker exec -i "$CONTAINER" psql -U postgres -d "$TEST_DB" -v ON_ERROR_STOP=1 <<'SQL'
SELECT table_name FROM information_schema.tables
WHERE table_schema = 'public' ORDER BY table_name;

DO $$
DECLARE
  faltando text;
BEGIN
  SELECT string_agg(nome, ', ') INTO faltando
  FROM (VALUES
    ('users'), ('cities'), ('categories'), ('stores'), ('products'),
    ('product_aliases'), ('receipts'), ('receipt_items'), ('price_observations')
  ) AS esperadas(nome)
  WHERE to_regclass('public.' || nome) IS NULL;

  IF faltando IS NOT NULL THEN
    RAISE EXCEPTION 'tabelas ausentes apos restaurar: %', faltando;
  END IF;
END
$$;

SELECT
  (SELECT count(*) FROM users) AS users,
  (SELECT count(*) FROM stores) AS stores,
  (SELECT count(*) FROM receipts) AS receipts,
  (SELECT count(*) FROM receipt_items) AS receipt_items;
SQL

echo "[restore-test] OK: backup restaura em banco separado e tabelas principais presentes"
