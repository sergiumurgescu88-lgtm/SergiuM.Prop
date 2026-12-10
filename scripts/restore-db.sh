#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# AurumDesk XAUUSD — Backup Verification & Restore Script
# Usage:
#   Verify integrity & test restore into a temporary database (quarterly drill):
#     DATABASE_URL=postgresql://... ./scripts/restore-db.sh --file ./backups/trading_db_xxx.sql.gz --verify-only
#   Full live restore (requires --confirm-restore):
#     DATABASE_URL=postgresql://... ./scripts/restore-db.sh --file ./backups/trading_db_xxx.sql.gz --confirm-restore
# =============================================================================

BACKUP_FILE=""
VERIFY_ONLY="false"
CONFIRM_RESTORE="false"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --file)
      BACKUP_FILE="${2:-}"
      shift 2
      ;;
    --verify-only)
      VERIFY_ONLY="true"
      shift
      ;;
    --confirm-restore)
      CONFIRM_RESTORE="true"
      shift
      ;;
    *)
      echo "Unknown option: $1"
      exit 1
      ;;
  esac
done

if [[ -z "$BACKUP_FILE" || ! -f "$BACKUP_FILE" ]]; then
  echo "Error: Specify an existing .sql.gz file via --file."
  exit 1
fi

if [[ -f "${BACKUP_FILE}.sha256" ]]; then
  echo "==> Verifying SHA-256 checksum..."
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum -c "${BACKUP_FILE}.sha256"
  elif command -v shasum >/dev/null 2>&1; then
    shasum -a 256 -c "${BACKUP_FILE}.sha256"
  fi
fi

echo "==> Verifying gzip archive integrity..."
gzip -t "$BACKUP_FILE"

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "Error: DATABASE_URL is required."
  exit 1
fi

if [[ "$VERIFY_ONLY" == "true" ]]; then
  TEMP_DB="aurumdesk_restore_test_$(date -u +%s)"
  BASE_URL="${DATABASE_URL%%\?*}"
  ADMIN_URL="${BASE_URL%/*}/postgres"
  echo "==> Running isolated quarterly test restore into ${TEMP_DB}..."
  psql "$ADMIN_URL" -v ON_ERROR_STOP=1 -c "CREATE DATABASE \"${TEMP_DB}\";"
  trap 'psql "$ADMIN_URL" -c "DROP DATABASE IF EXISTS \"${TEMP_DB}\";" >/dev/null 2>&1 || true' EXIT
  TEST_URL="${BASE_URL%/*}/${TEMP_DB}"
  gunzip -c "$BACKUP_FILE" | psql "$TEST_URL" -v ON_ERROR_STOP=1 >/dev/null
  echo "==> Test restore succeeded cleanly on ${TEMP_DB} (auto-cleaned)."
  exit 0
fi

if [[ "$CONFIRM_RESTORE" != "true" ]]; then
  echo "Refusing destructive restore without --confirm-restore (or pass --verify-only for a dry-run)."
  exit 1
fi

echo "==> Restoring backup ${BACKUP_FILE} into target database..."
gunzip -c "$BACKUP_FILE" | psql "$DATABASE_URL" -v ON_ERROR_STOP=1
echo "==> Database restore completed."
