# AurumDesk XAUUSD — Security Hardening Checklist & Testing Guide

This checklist documents every security safeguard implemented across **AurumDesk**, infrastructure hardening procedures for VPS/database deployment, and step-by-step verification tests.

---

## 1. Authentication Security

| Control | Status | Implementation Details | Testing Procedure |
| :--- | :--- | :--- | :--- |
| Short-lived JWT Access & Refresh Tokens | **Implemented** | `issueTokenPair` signs 15-minute access tokens (`ACCESS_TTL_SECONDS = 900`) and 7-day refresh tokens (`REFRESH_TTL_SECONDS = 604800`) with unique `jti` identifiers and server-side revocation on logout/rotation (`lib/authServer.ts`). | Inspect `expiresIn: 900` on `POST /api/v1/auth/login` and verify rotated refresh token invalidates the previous token on `POST /api/v1/auth/refresh`. |
| HttpOnly Cookies (Zero Browser Token Storage) | **Implemented** | Tokens are set via `HttpOnly; Secure; SameSite=None; Partitioned` cookies (`aurum_access_token`, `aurum_refresh_token`). `lib/api.ts` holds access tokens strictly in JS module memory and purges legacy `localStorage` token keys. | Open DevTools → Application → Local Storage and verify no `aurumdesk_access_token` or `aurumdesk_refresh_token` keys exist; inspect Response `Set-Cookie` headers for `HttpOnly; Secure; Partitioned`. |
| CSRF Protection (Double-Submit Token + Origin Check) | **Implemented** | `csrfCookieEmitterMiddleware` sets `aurum_csrf_token`, `lib/api.ts` forwards `X-CSRF-Token` and `X-Requested-With: AurumDeskClient`, and `isMutationOriginAllowed` validates origin + timing-safe double-submit token comparison (`server.ts`, `lib/securityMiddleware.ts`). | Submit a `POST /api/v1/auth/logout` with mismatched `X-CSRF-Token` header vs `aurum_csrf_token` cookie and confirm `403 Forbidden`. |
| Auth Endpoint Rate Limiting | **Implemented** | `authRateLimitMiddleware` limits auth mutations (`/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, `/bootstrap-admin`) to **10 requests per 15 minutes per IP** (`lib/securityStore.ts`). | Send 11 rapid requests to `POST /api/v1/auth/login` and verify request 11 returns `429 Too Many Requests` with `Retry-After`. |
| Account Lockout (5 Failed Attempts) | **Implemented** | `authenticateUser` checks `getAccountLockoutStatus` and locks the email for 15 minutes on the **5th consecutive failed password or 2FA attempt**, emitting a critical audit alert (`lib/authServer.ts`, `lib/securityStore.ts`). | Submit 5 consecutive wrong passwords to `POST /api/v1/auth/login`; verify attempts 1–4 return `401` and attempt 5 returns `423 Locked`. |
| Mandatory Trader 2FA (RFC 6238 TOTP) | **Implemented** | `trader` and `admin` roles mark `mandatory2faRequired = true`. Users enroll via `POST /api/v1/auth/2fa/setup` + `POST /api/v1/auth/2fa/verify` in **Settings → Security**, and `LoginView` prompts for the 6-digit code when active. | Enable TOTP in **Settings**, sign out, and sign back in: verify `LoginView` displays the 6-digit 2FA step before issuing session cookies. |

---

## 2. API Security

| Control | Status | Implementation Details | Testing Procedure |
| :--- | :--- | :--- | :--- |
| API Rate Limiting (IP + User) | **Implemented** | `apiRateLimitMiddleware` enforces **100 requests/min per IP** (`X-RateLimit-Limit`, `X-RateLimit-Remaining`) and **1,000 requests/hour per authenticated user** (`X-RateLimit-User-Limit`). | Inspect response headers on `GET /api/v1/security/status`; burst 101 requests within 60s to confirm `429`. |
| Strict Schema Validation (Zod) | **Implemented** | All API mutation handlers parse request payloads via strict `zod` schemas (`server.ts`, `lib/billingValidation.ts`, `lib/copyTradingValidation.ts`, `lib/chatValidation.ts`). | Send `{ "volumeLots": -5 }` to `POST /api/v1/trading/orders` and verify `400 Bad Request`. |
| Input Sanitization | **Implemented** | `sanitizeRequestMiddleware` invokes `sanitizeInputValue` recursively across JSON request bodies, stripping null bytes, inline `<script>` tags, `javascript:` URIs, prototype-pollution keys, and `$`-prefixed object keys (`lib/cryptoVault.ts`). | Submit `{ "name": "<script>alert(1)</script>Trader" }` to `PATCH /api/v1/auth/me` and confirm `<script>` is stripped prior to storage. |
| CORS Origin Allowlist | **Implemented** | `corsAllowlistMiddleware` checks `ALLOWED_ORIGINS`, `APP_URL`, trusted forwarded hosts, and localhost; untrusted cross-origin requests to `/api/*` are rejected with `403` and logged (`lib/securityMiddleware.ts`). | `curl -i -H "Origin: https://evil.example.com" http://127.0.0.1:3000/api/v1/market/quote` → confirm `403`. |
| API Versioning (`/api/v1/...`) | **Implemented** | `apiVersionRewriteMiddleware` normalizes `/api/v1/*` and emits `X-API-Version: v1` across API responses while maintaining backwards compatibility for `/api/*`. | Verify `GET /api/v1/market/quote` returns `200` with `X-API-Version: v1`. |

---

## 3. Data Protection

| Control | Status | Implementation Details | Testing Procedure |
| :--- | :--- | :--- | :--- |
| AES-256-GCM Secret Encryption | **Implemented** | `encryptSecret` / `decryptSecret` (`lib/cryptoVault.ts`) encrypt TOTP secrets (`lib/authServer.ts`) and cTrader Open API `clientSecret`, `accessToken`, and `refreshToken` (`lib/ctrader.ts`) with random 96-bit IVs and authentication tags. | Inspect `CTraderOpenApiManager` credentials fields in `lib/ctrader.ts` to verify only `{ alg: 'aes-256-gcm', iv, tag, ciphertext }` blobs remain stored in memory. |
| Password Hashing (`bcrypt`, cost 12) | **Implemented** | `BCRYPT_ROUNDS = 12` in `lib/authServer.ts`. | Verify generated hashes begin with `$2b$12$` or `$2a$12$`. |
| HSTS & Security Headers | **Implemented** | `securityHeadersMiddleware` sends `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and `Content-Security-Policy` with `frame-ancestors` allowlist (`lib/securityMiddleware.ts`). | `curl -I http://127.0.0.1:3000/api/v1/security/status` and confirm all security headers are present. |
| Parameterized Data Access | **Implemented** | Current server stores use strongly typed in-memory `Map` collections and Zod-validated parameters with zero dynamic SQL string concatenation. | Review codebase with `grep` for raw SQL string interpolation (`SELECT .* \$\{`); confirm zero matches. |

---

## 4. Trading Security

| Control | Status | Implementation Details | Testing Procedure |
| :--- | :--- | :--- | :--- |
| High-Value Trade Confirmation (`> $1,000`) | **Implemented** | `POST /api/v1/trading/orders` calculates order notional (`volumeLots * 100 * price`). When `> $1,000` and 2FA is active, execution requires a valid 6-digit TOTP code (`PlaceOrderModal.tsx`, `server.ts`). Optional email confirmation receipt flag is also supported. | With 2FA enabled, submit `volumeLots: 0.1` at `$3,705` (`$37,050` notional) without `totpCode` → `403 requires2FA: true`; resubmit with valid `totpCode` → `201`. |
| Immutable Hash-Chained Audit Log | **Implemented** | `recordSecurityAudit` links every trade authorization, position close, auth attempt, IP block, and GDPR action with sequential SHA-256 chain hashes (`prevHash` → `hash`) verified via `verifyAuditChain()` (`lib/securityStore.ts`). | Call `GET /api/v1/security/logs` and `GET /api/v1/security/status`; confirm `auditChainValid: true` and linked SHA-256 hashes. |
| Trading IP Whitelist | **Implemented** | `isIpAllowedForTrading` checks both `TRADING_IP_WHITELIST` env and per-user rules (`PUT /api/v1/security/ip-whitelist`, CIDR and exact IPv4/IPv6 support). | Set whitelist to `["203.0.113.99/32"]`, attempt `POST /api/v1/trading/orders` from `127.0.0.1`, confirm `403` + `TRADING_IP_BLOCKED` audit entry. |

---

## 5. Infrastructure Security (Deployment Runbook)

Execute these hardening steps on production VPS and managed database hosts before live capital routing:

1. **VPS / Linux Host Hardening**:
   - Disable password SSH login in `/etc/ssh/sshd_config`: `PasswordAuthentication no`, `PermitRootLogin no`, `PubkeyAuthentication yes`, then `sudo systemctl reload ssh`.
   - Enable UFW firewall allowing only SSH, HTTP, and HTTPS:
     ```bash
     sudo ufw default deny incoming
     sudo ufw default allow outgoing
     sudo ufw allow OpenSSH
     sudo ufw allow 80/tcp
     sudo ufw allow 443/tcp
     sudo ufw enable
     ```
   - Install and enable **Fail2ban** (`sudo apt install fail2ban && sudo systemctl enable --now fail2ban`) with custom jail rules for SSH and Nginx `401`/`429` bursts.
2. **Database Security**:
   - Enable volume/storage encryption at rest (e.g., LUKS/Cloud KMS AES-256) and enforce TLS (`sslmode=verify-full`) on database connections.
   - Restrict database network ingress to private VPC/loopback only and run automated encrypted daily snapshots (`pg_dump | gpg --symmetric --cipher-algo AES256`) shipped to off-host object storage with 30-day retention.
3. **Secrets Management**:
   - Populate `.env` / platform Secrets (`ENCRYPTION_MASTER_KEY`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CTRADER_CLIENT_SECRET`, `STRIPE_SECRET_KEY`) strictly via runtime environment injection; never commit `.env` to Git (`.gitignore` excludes `.env*`).

---

## 6. Compliance (GDPR & Legal)

| Control | Status | Implementation Details | Testing Procedure |
| :--- | :--- | :--- | :--- |
| GDPR Data Export (Article 20) | **Implemented** | `GET /api/v1/compliance/export` exports profile, security config, and audit logs as downloadable JSON (`SettingsPanel.tsx`, `server.ts`). | Click **Export My Data (JSON)** in Settings or call `GET /api/v1/compliance/export` → confirm structured JSON download. |
| GDPR Right to Deletion (Article 17) | **Implemented** | `DELETE /api/v1/compliance/account` requires `{ confirmation: "DELETE" }`, revokes tokens, clears cookies, purges user records, and anonymizes audit actor IDs (`lib/authServer.ts`, `lib/securityStore.ts`). | Type `DELETE` in Settings → Security or send `DELETE /api/v1/compliance/account` → confirm `200` and cleared session cookies. |
| Cookie Consent Banner | **Implemented** | `CookieConsentBanner.tsx` provides **Essential Only**, **Accept All**, and granular **Customize** toggles synced via `POST /api/v1/compliance/consent`, reopenable via Footer **Cookie Preferences**. | Clear `aurumdesk_cookie_consent_v1` in browser storage, reload, customize preferences, and confirm `POST /api/v1/compliance/consent` returns `200`. |
| Terms of Service & Privacy Policy | **Implemented** | `Footer.tsx` dialogs document leveraged XAUUSD risk disclaimers, **No Financial Advice** terms, AES-256-GCM encryption practices, third-party processors (cTrader, Stripe, Google/GitHub OAuth), and GDPR rights. | Open **Risk Disclosure**, **Terms of Service**, and **Privacy Policy** modals in the page footer. |

---

## 7. Security Monitoring & Audits

| Control | Status | Implementation Details | Testing Procedure |
| :--- | :--- | :--- | :--- |
| Security Event & Anomaly Logging | **Implemented** | Failed logins, account lockouts, rate-limit violations, untrusted CORS blocks, IP whitelist rejections, 2FA failures, and admin claims are captured in `auditLog` (`lib/securityStore.ts`). | Trigger a failed login or blocked IP trade and inspect `GET /api/v1/security/logs`. |
| Critical Event Webhook Alerts | **Implemented** | Events with `severity: 'critical'` (`ACCOUNT_LOCKED`, `AUTH_RATE_LIMIT_EXCEEDED`, `TRADING_IP_BLOCKED`, `ADMIN_CLAIMED`) trigger HTTPS POST alerts when `SECURITY_ALERT_WEBHOOK_URL` is configured. | Configure `SECURITY_ALERT_WEBHOOK_URL` to a webhook receiver and lock an account with 5 failed logins to observe immediate JSON alert delivery. |
| Dependency & Periodic Audit Cadence | **Verified** | Run `bun audit` before releases (`ws@8.23.2` direct dependency is patched; note `@google/genai` / `socket.io-client` transitive `ws@8.21.3` advisory does not affect direct server WebSocket server `ws@8.23.2`). | Run `bun audit` and `npm run lint` in CI prior to deployment. |
