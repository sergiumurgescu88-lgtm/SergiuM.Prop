# AurumDesk XAUUSD — CI/CD & Production Operations Guide

## 1. GitHub Repository Branching & Protection

Configure three long-lived branches:
- `main` — Production (triggers GHCR image push + production VPS/Vercel deploy)
- `staging` — Pre-production verification (triggers staging image + staging deploy)
- `develop` — Active integration branch (runs CI checks on every push & PR)

Create branches from `main`:
```bash
git checkout -b staging main && git push -u origin staging
git checkout -b develop staging && git push -u origin develop
```

Protect `main` and `staging` in **GitHub Settings -> Branches -> Branch protection rules** (or via GitHub CLI):
- Require a pull request before merging (`required_approving_review_count: 1`, `require_code_owner_reviews: true` using `.github/CODEOWNERS`)
- Require status checks to pass before merging (`Lint, Type Check, Test & Build`)
- Require branches to be up to date before merging
- Restrict force pushes and deletions

Example GitHub CLI rule setup for `main`:
```bash
gh api -X PUT "repos/OWNER/REPO/branches/main/protection" \
  -f required_status_checks='{"strict":true,"contexts":["Lint, Type Check, Test & Build"]}' \
  -f enforce_admins=true \
  -f required_pull_request_reviews='{"required_approving_review_count":1,"require_code_owner_reviews":true}' \
  -f restrictions=null
```

---

## 2. Required GitHub Actions Secrets & Variables

Set these under **GitHub Settings -> Secrets and variables -> Actions**:

### Repository Variables (`vars`)
- `DEPLOY_TARGET`: `vps` (default) or `vercel`
- `VPS_APP_DIR`: `/opt/aurumdesk`

### Repository Secrets (`secrets`)
- **VPS Deployment**: `VPS_HOST`, `VPS_PORT` (default `22`), `VPS_USER`, `VPS_SSH_KEY`, `SMOKE_BASE_URL` (`https://trade.example.com`)
- **Vercel Deployment (alternative)**: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`
- **Notifications**: `SLACK_WEBHOOK_URL`, `DISCORD_WEBHOOK_URL`

---

## 3. Workflows Summary

- **CI (`.github/workflows/ci.yml`)**: Runs on pushes & PRs to `main`, `staging`, `develop`. Executes `npm run lint:eslint`, `npm run type-check`, `npm test` (Vitest), `npm run build` (Vite), and `esbuild server.ts` server bundle verification.
- **CD (`.github/workflows/cd.yml`)**: Runs on merges to `main` (production) or `staging` (staging). Builds multi-stage `Dockerfile`, pushes to `ghcr.io`, deploys to VPS (or Vercel), runs `/api/v1/security/status` and `/api/v1/market/quote?symbol=XAUUSD` smoke checks, and sends Slack/Discord notifications.

---

## 4. VPS Setup, SSL, Deploy & Rollback

1. Provision server & firewall (`22`, `80`, `443`), Fail2ban, Docker, Certbot SSL, and cron jobs:
   ```bash
   sudo DOMAIN=trade.example.com EMAIL=ops@example.com ./scripts/vps-setup.sh
   ```
2. Create `/opt/aurumdesk/.env` from `.env.example` with strong secrets (`POSTGRES_PASSWORD`, `REDIS_PASSWORD`, `ENCRYPTION_MASTER_KEY`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`).
3. Deploy manually if needed:
   ```bash
   ./scripts/deploy.sh --target vps --env production
   ```
4. Roll back instantaneously (optionally restoring the pre-migration SQL snapshot):
   ```bash
   ./scripts/rollback.sh
   ./scripts/rollback.sh --restore-db ./backups/trading_db_YYYYMMDD_HHMMSS.sql.gz
   ```

---

## 5. Vercel Alternative Deployment

`vercel.json` is preconfigured for Vite SPA routing, `/api/*` handling, immutable `/assets/*` cache headers, and strict CSP/HSTS/XFO headers.
1. Set `DEPLOY_TARGET=vercel` in GitHub Repository Variables and add `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`.
2. Add environment variables in Vercel Project Settings -> Environment Variables (Production & Preview).
3. Pull requests automatically receive Preview deployments; merges to `main` promote to Production.

---

## 6. Database Migrations & Backup Strategy

- **Schema & Migrations**: Defined in `/prisma/schema.prisma` with SQL migrations under `/prisma/migrations/`.
- **Backup-Before-Migrate**: `./scripts/deploy.sh --target vps` automatically triggers `./scripts/backup-db.sh` before running `prisma migrate deploy`.
- **Daily Automated Backups**: Cron runs at `02:00 UTC` via `./scripts/backup-db.sh`:
  - `pg_dump` compressed (`gzip -9`) + `.sha256` checksum
  - Tarball archive of `public/uploads` and `logs/`
  - **30-day retention** locally + optional offsite sync to AWS S3 / Backblaze B2 (`BACKUP_S3_URI`, `BACKUP_S3_ENDPOINT`)
- **Quarterly Restore Verification Drill**:
  ```bash
  DATABASE_URL=postgresql://... ./scripts/restore-db.sh --file ./backups/trading_db_YYYYMMDD_HHMMSS.sql.gz --verify-only
  ```

---

## 7. Monitoring & Alerting

- **UptimeRobot / Pingdom**: Monitor `https://your-domain/api/v1/security/status` every 1–5 minutes (expects HTTP `200`).
- **Host Cron Monitor**: `./scripts/monitoring.sh` checks `/api/v1/security/status`, PostgreSQL, Redis, disk usage (`<85%`), and TLS expiry (`>=14 days`), alerting `SLACK_WEBHOOK_URL` / `DISCORD_WEBHOOK_URL` on failure.
- **Error & Performance Tracking**: Set `SENTRY_DSN` and `VITE_SENTRY_DSN` in `.env` / Vercel secrets, and enable Vercel Analytics in the Vercel dashboard when hosting on Vercel.
