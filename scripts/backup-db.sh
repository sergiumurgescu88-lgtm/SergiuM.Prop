#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# AurumDesk XAUUSD — Automated Daily Backup & Offsite Sync (30-Day Retention)
# Usage: DATABASE_URL=postgresql://... ./scripts/backup-db.sh
# Optional offsite storage (S3 or Backblaze B2 S3-compatible):
#   BACKUP_S3_URI=s3://my-bucket/aurumdesk
#   BACKUP_S3_ENDPOINT=https://s3.us-west-004.backblazeb2.com
# =============================================================================

BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
TIMESTAMP="$(date -u +%Y%m%d_%H%M%S)"
DB_BACKUP_FILE="${BACKUP_DIR}/trading_db_${TIMESTAMP}.sql.gz"
FILES_BACKUP_FILE="${BACKUP_DIR}/app_files_${TIMESTAMP}.tar.gz"

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "Error: DATABASE_URL environment variable is required."
  exit 1
fi

if ! command -v pg_dump >/dev/null 2>&1; then
  echo "Error: pg_dump not found. Install postgresql-client."
  exit 1
fi

mkdir -p "$BACKUP_DIR"

echo "==> Starting PostgreSQL backup -> ${DB_BACKUP_FILE}"
pg_dump "$DATABASE_URL" --no-owner --no-acl --clean --if-exists | gzip -9 > "$DB_BACKUP_FILE"

if command -v sha256sum >/dev/null 2>&1; then
  sha256sum "$DB_BACKUP_FILE" > "${DB_BACKUP_FILE}.sha256"
elif command -v shasum >/dev/null 2>&1; then
  shasum -a 256 "$DB_BACKUP_FILE" > "${DB_BACKUP_FILE}.sha256"
fi

ARCHIVE_SOURCES=()
[[ -d "public/uploads" ]] && ARCHIVE_SOURCES+=("public/uploads")
[[ -d "logs" ]] && ARCHIVE_SOURCES+=("logs")

if [[ ${#ARCHIVE_SOURCES[@]} -gt 0 ]]; then
  echo "==> Archiving uploaded assets & logs -> ${FILES_BACKUP_FILE}"
  tar -czf "$FILES_BACKUP_FILE" "${ARCHIVE_SOURCES[@]}"
fi

if [[ -n "${BACKUP_S3_URI:-}" ]]; then
  if command -v aws >/dev/null 2>&1; then
    S3_ARGS=()
    if [[ -n "${BACKUP_S3_ENDPOINT:-}" ]]; then
      S3_ARGS+=(--endpoint-url "$BACKUP_S3_ENDPOINT")
    fi
    echo "==> Uploading backups to offsite storage (${BACKUP_S3_URI})..."
    aws "${S3_ARGS[@]}" s3 cp "$DB_BACKUP_FILE" "${BACKUP_S3_URI%/}/db/$(basename "$DB_BACKUP_FILE")"
    aws "${S3_ARGS[@]}" s3 cp "${DB_BACKUP_FILE}.sha256" "${BACKUP_S3_URI%/}/db/$(basename "${DB_BACKUP_FILE}.sha256")"
    if [[ -f "$FILES_BACKUP_FILE" ]]; then
      aws "${S3_ARGS[@]}" s3 cp "$FILES_BACKUP_FILE" "${BACKUP_S3_URI%/}/files/$(basename "$FILES_BACKUP_FILE")"
    fi
  else
    echo "Warning: BACKUP_S3_URI is set but aws CLI is not installed; skipping offsite upload."
  fi
fi

echo "==> Pruning local backups older than ${RETENTION_DAYS} days..."
find "$BACKUP_DIR" -type f \( -name "trading_db_*.sql.gz" -o -name "trading_db_*.sha256" -o -name "app_files_*.tar.gz" \) -mtime +"$RETENTION_DAYS" -delete

echo "==> Backup completed: ${DB_BACKUP_FILE}"
