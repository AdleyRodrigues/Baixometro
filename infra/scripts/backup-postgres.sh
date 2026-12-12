#!/usr/bin/env bash
# Backup diario do Postgres de producao, com rotacao local e, opcionalmente,
# copia para fora da VM no Cloudflare R2 (plano gratuito).
# Roda no host da VM, fora do Docker.
#
# Uso manual:   sudo /opt/baixometro/infra/scripts/backup-postgres.sh
# Agendamento:  cron diario (ver infra/DEPLOY.md)
#
# Variaveis opcionais (em /etc/baixometro/backup.env):
#   R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET
#   OFF_SITE_ENABLED=1 (padrao 1 quando as chaves R2 existem; 0 desliga o envio)
#   LOCAL_RETENTION_DAYS=7, REMOTE_RETENTION_DAYS=30
# Sem as chaves R2 o script continua fazendo o backup local e avisa que a copia
# externa ficou desligada. Nada quebra.
set -euo pipefail

ENV_FILE="${ENV_FILE:-/etc/baixometro/backup.env}"
if [[ -f "$ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
fi

CONTAINER="${POSTGRES_CONTAINER:-baixometro-postgres-prod}"
DB_USER="${POSTGRES_USER:-baixometro}"
DB_NAME="${POSTGRES_DB:-baixometro}"
LOCAL_DIR="${BACKUP_DIR:-/var/backups/baixometro}"
LOCAL_RETENTION_DAYS="${LOCAL_RETENTION_DAYS:-7}"
REMOTE_RETENTION_DAYS="${REMOTE_RETENTION_DAYS:-30}"

R2_READY=0
if [[ -n "${R2_ACCOUNT_ID:-}" && -n "${R2_ACCESS_KEY_ID:-}" && -n "${R2_SECRET_ACCESS_KEY:-}" && -n "${R2_BUCKET:-}" ]]; then
  R2_READY=1
fi
OFF_SITE_ENABLED="${OFF_SITE_ENABLED:-$R2_READY}"

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
FILE="baixometro-${STAMP}.dump"

mkdir -p "$LOCAL_DIR"

echo "[$(date -u +%FT%TZ)] Gerando ${FILE} a partir de ${CONTAINER}"
docker exec "$CONTAINER" pg_dump -U "$DB_USER" -d "$DB_NAME" -Fc > "${LOCAL_DIR}/${FILE}"

# Rotacao local: apaga dumps mais antigos que a retencao.
find "$LOCAL_DIR" -name 'baixometro-*.dump' -type f -mtime +"$LOCAL_RETENTION_DAYS" -delete

if [[ "$OFF_SITE_ENABLED" != "1" ]]; then
  echo "[$(date -u +%FT%TZ)] Copia externa desligada (OFF_SITE_ENABLED=0). Backup local em ${LOCAL_DIR}/${FILE}"
  exit 0
fi

if [[ "$R2_READY" != "1" ]]; then
  echo "[$(date -u +%FT%TZ)] AVISO: copia externa pedida mas faltam R2_ACCOUNT_ID/R2_ACCESS_KEY_ID/R2_SECRET_ACCESS_KEY/R2_BUCKET." >&2
  echo "[$(date -u +%FT%TZ)] Backup local mantido em ${LOCAL_DIR}/${FILE}" >&2
  exit 0
fi

# Credenciais do R2 passam so por variaveis de ambiente do rclone.
export RCLONE_CONFIG_R2_TYPE=s3
export RCLONE_CONFIG_R2_PROVIDER=Cloudflare
export RCLONE_CONFIG_R2_ACCESS_KEY_ID="$R2_ACCESS_KEY_ID"
export RCLONE_CONFIG_R2_SECRET_ACCESS_KEY="$R2_SECRET_ACCESS_KEY"
export RCLONE_CONFIG_R2_ENDPOINT="https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com"
export RCLONE_CONFIG_R2_ACL=private

echo "[$(date -u +%FT%TZ)] Enviando para r2:${R2_BUCKET}/postgres/${FILE}"
rclone copyto "${LOCAL_DIR}/${FILE}" "r2:${R2_BUCKET}/postgres/${FILE}" --s3-no-check-bucket

# Rotacao remota.
rclone delete "r2:${R2_BUCKET}/postgres" --min-age "${REMOTE_RETENTION_DAYS}d" || true

echo "[$(date -u +%FT%TZ)] Backup concluido: ${LOCAL_DIR}/${FILE} (local + R2)"
