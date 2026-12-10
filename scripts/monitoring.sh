#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# AurumDesk XAUUSD — Service Health, TLS & Webhook Alerting Script
# Usage: APP_HEALTH_URL=http://127.0.0.1:3000 ./scripts/monitoring.sh
# =============================================================================

APP_HEALTH_URL="${APP_HEALTH_URL:-http://127.0.0.1:3000}"
REDIS_HOST="${REDIS_HOST:-127.0.0.1}"
REDIS_PORT="${REDIS_PORT:-6379}"
MAX_DISK_PERCENT="${MAX_DISK_PERCENT:-85}"
MONITOR_DOMAIN="${MONITOR_DOMAIN:-}"

FAILURES=0
FAILURE_DETAILS=""

record_failure() {
  local msg="$1"
  echo "[FAIL] ${msg}"
  FAILURES=$((FAILURES + 1))
  FAILURE_DETAILS="${FAILURE_DETAILS}\n- ${msg}"
}

check_http() {
  local endpoint="${APP_HEALTH_URL%/}/api/v1/security/status"
  local status
  status="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "$endpoint")" || status="000"
  if [[ "$status" =~ ^2[0-9]{2}$ ]]; then
    echo "[OK]   API health endpoint ${endpoint} responded (${status})"
  else
    record_failure "API health endpoint ${endpoint} returned status ${status}"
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
    record_failure "PostgreSQL is unreachable"
  fi
}

check_redis() {
  if ! command -v redis-cli >/dev/null 2>&1; then
    echo "[SKIP] redis-cli not installed; skipping Redis check"
    return
  fi
  local auth_args=()
  if [[ -n "${REDIS_PASSWORD:-}" ]]; then
    auth_args=(-a "$REDIS_PASSWORD" --no-auth-warning)
  fi
  if [[ "$(redis-cli -h "$REDIS_HOST" -p "$REDIS_PORT" "${auth_args[@]}" ping 2>/dev/null || true)" == "PONG" ]]; then
    echo "[OK]   Redis (${REDIS_HOST}:${REDIS_PORT}) responded PONG"
  else
    record_failure "Redis (${REDIS_HOST}:${REDIS_PORT}) did not respond"
  fi
}

check_disk() {
  local usage
  usage="$(df -P / | awk 'NR==2 {gsub("%",""); print $5}')"
  if [[ -n "$usage" && "$usage" -lt "$MAX_DISK_PERCENT" ]]; then
    echo "[OK]   Root disk utilization is ${usage}% (threshold ${MAX_DISK_PERCENT}%)"
  else
    record_failure "Root disk utilization is ${usage:-unknown}% (>= ${MAX_DISK_PERCENT}%)"
  fi
}

check_ssl_expiry() {
  if [[ -z "$MONITOR_DOMAIN" ]] || ! command -v openssl >/dev/null 2>&1; then
    return
  fi
  local end_date end_epoch now_epoch days_left
  end_date="$(echo | openssl s_client -servername "$MONITOR_DOMAIN" -connect "${MONITOR_DOMAIN}:443" 2>/dev/null | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2 || true)"
  if [[ -n "$end_date" ]]; then
    end_epoch="$(date -d "$end_date" +%s 2>/dev/null || echo 0)"
    now_epoch="$(date +%s)"
    days_left="$(( (end_epoch - now_epoch) / 86400 ))"
    if [[ "$days_left" -ge 14 ]]; then
      echo "[OK]   TLS cert for ${MONITOR_DOMAIN} valid for ${days_left} days"
    else
      record_failure "TLS cert for ${MONITOR_DOMAIN} expires in ${days_left} days"
    fi
  fi
}

send_alerts() {
  local summary
  summary="AurumDesk Health Alert ($(hostname) @ $(date -u +%Y-%m-%dT%H:%M:%SZ)): ${FAILURES} check(s) failed.${FAILURE_DETAILS}"
  local escaped
  escaped="$(printf '%s' "$summary" | sed 's/"/\\"/g')"

  if [[ -n "${SLACK_WEBHOOK_URL:-}" ]]; then
    curl -s -X POST -H 'Content-type: application/json' \
      --data "{\"text\":\"${escaped}\"}" \
      "$SLACK_WEBHOOK_URL" >/dev/null || true
  fi
  if [[ -n "${DISCORD_WEBHOOK_URL:-}" ]]; then
    curl -s -X POST -H 'Content-type: application/json' \
      --data "{\"content\":\"${escaped}\"}" \
      "$DISCORD_WEBHOOK_URL" >/dev/null || true
  fi
}

echo "==> AurumDesk Health Check ($(date -u +%Y-%m-%dT%H:%M:%SZ))"
check_http
check_postgres
check_redis
check_disk
check_ssl_expiry

if [[ "$FAILURES" -gt 0 ]]; then
  send_alerts
  echo "==> Health check completed with ${FAILURES} failure(s)."
  exit 1
fi

echo "==> All checks passed."
