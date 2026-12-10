#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# AurumDesk XAUUSD — Automated Rollback Script
# Usage:
#   ./scripts/rollback.sh
#   ./scripts/rollback.sh --to <git-sha-or-tag> [--image <docker-image>] [--restore-db <backup.sql.gz>]
# =============================================================================

STATE_FILE=".deploy-state"
TARGET_SHA=""
TARGET_IMAGE=""
RESTORE_DB_FILE=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --to)
      TARGET_SHA="${2:-}"
      shift 2
      ;;
    --image)
      TARGET_IMAGE="${2:-}"
      shift 2
      ;;
    --restore-db)
      RESTORE_DB_FILE="${2:-}"
      shift 2
      ;;
    *)
      echo "Unknown option: $1"
      echo "Usage: $0 [--to <sha>] [--image <ref>] [--restore-db <backup.sql.gz>]"
      exit 1
      ;;
  esac
done

if [[ -f "$STATE_FILE" ]]; then
  # shellcheck disable=SC1090
  source "$STATE_FILE"
  TARGET_SHA="${TARGET_SHA:-${PREV_SHA:-}}"
  TARGET_IMAGE="${TARGET_IMAGE:-${PREV_IMAGE:-}}"
fi

if [[ -f ".env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

if [[ -n "$RESTORE_DB_FILE" ]]; then
  echo "==> Restoring pre-migration database snapshot: ${RESTORE_DB_FILE}"
  ./scripts/restore-db.sh --file "$RESTORE_DB_FILE" --confirm-restore
fi

if [[ -n "$TARGET_SHA" && "$TARGET_SHA" != "none" && -d ".git" ]]; then
  echo "==> Checking out previous revision ${TARGET_SHA}..."
  git checkout "$TARGET_SHA"
fi

if [[ -n "$TARGET_IMAGE" && "$TARGET_IMAGE" != "aurumdesk-xauusd:latest" ]]; then
  echo "==> Rolling back Docker container to image ${TARGET_IMAGE}..."
  export APP_IMAGE="$TARGET_IMAGE"
  docker pull "$APP_IMAGE" || true
  docker compose up -d --no-build --remove-orphans
else
  echo "==> Rebuilding and starting previous application revision..."
  docker compose build app
  docker compose up -d --remove-orphans
fi

echo "==> Verifying service health after rollback..."
for _ in $(seq 1 12); do
  if curl --fail --silent --max-time 5 "http://127.0.0.1:3000/api/v1/security/status" >/dev/null 2>&1; then
    echo "==> Rollback succeeded and application is healthy."
    exit 0
  fi
  sleep 5
done

echo "Error: Application still failing health checks after rollback."
exit 1
