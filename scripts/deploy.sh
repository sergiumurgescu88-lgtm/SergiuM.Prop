#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# AurumDesk XAUUSD — Deployment Script (Vercel / Railway)
# Usage: ./scripts/deploy.sh --target <vercel|railway> [--env <staging|production>]
# =============================================================================

TARGET=""
DEPLOY_ENV="staging"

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
    *)
      echo "Unknown option: $1"
      echo "Usage: $0 --target <vercel|railway> [--env <staging|production>]"
      exit 1
      ;;
  esac
done

if [[ "$TARGET" != "vercel" && "$TARGET" != "railway" ]]; then
  echo "Error: --target must be 'vercel' or 'railway'."
  exit 1
fi

if [[ "$DEPLOY_ENV" != "staging" && "$DEPLOY_ENV" != "production" ]]; then
  echo "Error: --env must be 'staging' or 'production'."
  exit 1
fi

echo "==> Running pre-deploy type check and production build..."
npm run lint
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
