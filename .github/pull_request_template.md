## Summary
Describe the changes in this pull request and target branch (`develop` -> `staging` -> `main`).

## Type of Change
- [ ] Feature / Optimization
- [ ] Security Hardening
- [ ] Bug Fix
- [ ] Database Migration (`prisma/migrations/`)
- [ ] Infrastructure / CI/CD

## Verification Checklist
- [ ] `npm run lint:eslint` passes locally
- [ ] `npm run type-check` passes locally
- [ ] `npm test` passes locally
- [ ] `npm run build` succeeds cleanly
- [ ] Database migration tested with pre-migration backup (`./scripts/backup-db.sh`)
- [ ] No API keys, tokens, or `.env` secrets committed
