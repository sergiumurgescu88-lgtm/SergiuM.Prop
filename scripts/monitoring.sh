#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# AurumDesk XAUUSD — Service Health & Monitoring Check Script
# Usage: APP_HEALTH_URL=http://localhost:3000 ./scripts/monitoring.sh
# =============================================================================

APP_HEALTH_URL="${APP_HEALTH_URL:-http://127.0.0.1:3000}"
REDIS_HOST="${REDIS_HOST:-127.0.0.1}"
REDIS_PORT="${REDIS_PORT:-6379}"
MAX_DISK_PERCENT="${MAX_DISK_PERCENT:-85}"

FAILURES=0

check_http() {
  local status
  status="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "${APP_HEALTH_URL}")" || status="000"
  if [[ "$status" =~ ^2[0-9]{2}$ || "$status" =~ ^3[0-9]{2}$ ]]; then
    echo "[OK]   HTTP endpoint ${APP_HEALTH_URL} responded (${status})"
  else
    echo "[FAIL] HTTP endpoint ${APP_HEALTH_URL} returned status ${status}"
    FAILURES=$((FAILURES + 1))
  fi
}

check_postgres() {
  if [[ -z "${DATABASE_URL:-}" ]]; then
    echo "[SKIP] DATABASE_URL not set; skipping PostgreSQL check"
    return
  fi
  if command -v pg_isready >/dev/null 2>&1 && pg_isready -d "$DATABASE_URL" -t 3 >/dev/null 2>&1; then
    echo "[OK]   PostgreSQL is accepting connections"
  else
    echo "[FAIL] PostgreSQL is unreachable"
    FAILURES=$((FAILURES + 1))
  fi
}

check_redis() {
  if ! command -v redis-cli >/dev/null 2>&1; then
    echo "[SKIP] redis-cli not installed; skipping Redis check"
    return
  fi
  if [[ "$(redis-cli -h "$REDIS_HOST" -p "$REDIS_PORT" ping 2>/dev/null || true)" == "PONG" ]]; then
    echo "[OK]   Redis (${REDIS_HOST}:${REDIS_PORT}) responded PONG"
  else
    echo "[FAIL] Redis (${REDIS_HOST}:${REDIS_PORT}) did not respond"
    FAILURES=$((FAILURES + 1))
  fi
}

check_disk() {
  local usage
  usage="$(df -P / | awk 'NR==2 {gsub("%",""); print $5}')"
  if [[ -n "$usage" && "$usage" -lt "$MAX_DISK_PERCENT" ]]; then
    echo "[OK]   Root disk utilization is ${usage}% (threshold ${MAX_DISK_PERCENT}%)"
  else
    echo "[FAIL] Root disk utilization is ${usage:-unknown}% (>= ${MAX_DISK_PERCENT}%)"
    FAILURES=$((FAILURES + 1))
  fi
}

echo "==> AurumDesk Health Check ($(date -u +%Y-%m-%dT%H:%M:%SZ))"
check_http
check_postgres
check_redis
check_disk

if [[ "$FAILURES" -gt 0 ]]; then
  echo "==> Health check completed with ${FAILURES} failure(s)."
  exit 1
fi

echo "==> All checks passed."
