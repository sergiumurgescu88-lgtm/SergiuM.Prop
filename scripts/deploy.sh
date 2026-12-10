#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# AurumDesk XAUUSD — Automated Deployment Script (VPS / Vercel / Railway)
# Usage:
#   ./scripts/deploy.sh --target vps --env production [--branch main] [--image ghcr.io/...]
#   ./scripts/deploy.sh --target vercel --env staging
# =============================================================================

TARGET=""
DEPLOY_ENV="staging"
BRANCH=""
APP_IMAGE_ARG=""
STATE_FILE=".deploy-state"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --target)
      TARGET="${2:-}"
      shift 2
      ;;
    --env)
      DEPLOY_ENV="${2:-staging}"
      shift 2
      ;;
    --branch)
      BRANCH="${2:-}"
      shift 2
      ;;
    --image)
      APP_IMAGE_ARG="${2:-}"
      shift 2
      ;;
    *)
      echo "Unknown option: $1"
      echo "Usage: $0 --target <vps|vercel|railway> [--env <staging|production>] [--branch <name>] [--image <ref>]"
      exit 1
      ;;
  esac
done

if [[ "$TARGET" != "vps" && "$TARGET" != "vercel" && "$TARGET" != "railway" ]]; then
  echo "Error: --target must be 'vps', 'vercel', or 'railway'."
  exit 1
fi

if [[ "$DEPLOY_ENV" != "staging" && "$DEPLOY_ENV" != "production" ]]; then
  echo "Error: --env must be 'staging' or 'production'."
  exit 1
fi

if [[ -z "$BRANCH" ]]; then
  if [[ "$DEPLOY_ENV" == "production" ]]; then
    BRANCH="main"
  else
    BRANCH="staging"
  fi
fi

if [[ "$TARGET" == "vps" ]]; then
  echo "==> Saving rollback state..."
  PREV_SHA="$(git rev-parse HEAD 2>/dev/null || echo 'none')"
  PREV_IMAGE="$(docker inspect --format='{{.Config.Image}}' aurumdesk_app 2>/dev/null || echo 'aurumdesk-xauusd:latest')"
  LAST_BACKUP=""

  if [[ -f ".env" ]]; then
    set -a
    # shellcheck disable=SC1091
    source .env
    set +a
  fi

  if [[ -d ".git" ]]; then
    echo "==> Pulling latest code from origin/${BRANCH}..."
    git fetch origin "$BRANCH"
    git checkout "$BRANCH"
    git pull --ff-only origin "$BRANCH"
  fi

  if [[ -n "${DATABASE_URL:-}" && -x "./scripts/backup-db.sh" ]] && command -v pg_dump >/dev/null 2>&1; then
    echo "==> Creating pre-migration database backup..."
    ./scripts/backup-db.sh
    LAST_BACKUP="$(find "${BACKUP_DIR:-./backups}" -maxdepth 1 -type f -name 'trading_db_*.sql.gz' | sort | tail -n 1 || true)"
  else
    echo "==> Skipping host pg_dump backup (DATABASE_URL or pg_dump not present on host)."
  fi

  cat >"$STATE_FILE" <<EOF
PREV_SHA=${PREV_SHA}
PREV_IMAGE=${PREV_IMAGE}
LAST_BACKUP=${LAST_BACKUP}
DEPLOY_ENV=${DEPLOY_ENV}
DEPLOYED_AT=$(date -u +%Y-%m-%dT%H:%M:%SZ)
EOF

  if [[ -n "$APP_IMAGE_ARG" ]]; then
    export APP_IMAGE="$APP_IMAGE_ARG"
    echo "==> Pulling Docker image ${APP_IMAGE}..."
    docker pull "$APP_IMAGE"
    docker compose up -d --no-build --remove-orphans
  else
    echo "==> Building and restarting Docker Compose stack..."
    docker compose build app
    docker compose up -d --remove-orphans
  fi

  if [[ -f "prisma/schema.prisma" ]]; then
    echo "==> Running Prisma migrations inside app container..."
    docker compose exec -T app sh -c 'if command -v prisma >/dev/null 2>&1; then prisma migrate deploy; else npx --no-install prisma migrate deploy || echo "Prisma CLI unavailable in runtime image; ensure migrations ran via external runner."; fi'
  fi

  echo "==> Waiting for application health check..."
  HEALTH_OK="false"
  for _ in $(seq 1 12); do
    if curl --fail --silent --max-time 5 "http://127.0.0.1:3000/api/v1/security/status" >/dev/null 2>&1; then
      HEALTH_OK="true"
      break
    fi
    sleep 5
  done

  if [[ "$HEALTH_OK" != "true" ]]; then
    echo "Error: Application failed health check after deployment! Run ./scripts/rollback.sh"
    exit 1
  fi

  echo "==> VPS deployment (${DEPLOY_ENV}) verified and healthy."
  exit 0
fi

echo "==> Running pre-deploy type check, ESLint, tests, and production build..."
npm run lint:eslint
npm run type-check
npm test
npm run build

if [[ "$TARGET" == "vercel" ]]; then
  if ! command -v vercel >/dev/null 2>&1; then
    echo "Error: Vercel CLI is not installed. Run: npm i -g vercel"
    exit 1
  fi
  if [[ "$DEPLOY_ENV" == "production" ]]; then
    echo "==> Deploying to Vercel (production)..."
    vercel deploy --prod --yes
  else
    echo "==> Deploying to Vercel (preview/staging)..."
    vercel deploy --yes
  fi
elif [[ "$TARGET" == "railway" ]]; then
  if ! command -v railway >/dev/null 2>&1; then
    echo "Error: Railway CLI is not installed. Run: npm i -g @railway/cli"
    exit 1
  fi
  echo "==> Deploying to Railway (${DEPLOY_ENV})..."
  railway up --environment "$DEPLOY_ENV" --detach
fi

echo "==> Deployment to ${TARGET} (${DEPLOY_ENV}) completed successfully."
