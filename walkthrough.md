# Security Summary

The **AurumDesk XAUUSD** trading terminal is protected across authentication, API ingress, credential storage, trade execution, compliance, and security event monitoring:

- **Token Storage & Session Protection**: Access and refresh JWTs (15-minute access TTL, 7-day rotating refresh TTL) are delivered strictly in `HttpOnly; Secure; SameSite=None; Partitioned` cookies, and the API client keeps the bearer token in memory while scrubbing any legacy client-storage token entries. Mutating routes enforce trusted origin allowlisting and double-submit `X-CSRF-Token` verification.
- **Account Lockout & Mandatory Trader 2FA**: Passwords use `bcrypt` with cost factor **12**. Five consecutive failed password or 2FA attempts lock the account for 15 minutes (`423 Locked`) and dispatch a critical security alert. RFC-6238 TOTP 2FA (`lib/cryptoVault.ts`) protects trader sign-ins and orders above `$1,000` notional when enrolled.
- **Encrypted Secret Storage**: Sensitive cTrader Open API credentials (`clientSecret`, `accessToken`, `refreshToken`) and user TOTP secrets are encrypted using **AES-256-GCM** with 96-bit IVs and authentication tags (`lib/cryptoVault.ts`), decrypting only at the point of outbound WebSocket authentication or code verification.
- **API Versioning, Rate Limiting & Headers**: All `/api/v1/*` and `/api/*` endpoints apply `Strict-Transport-Security`, iframe-compatible `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, strict CORS allowlisting, recursive input sanitization, and sliding-window rate limits (10 auth requests / 15m per IP; 100 API requests / min per IP; 1,000 requests / hour per user).
- **Trade Guardrails, Audit Integrity & GDPR**: High-value trade authorizations, IP whitelist checks (`TRADING_IP_WHITELIST` and per-user CIDRs), and GDPR data export/deletion actions are linked in a SHA-256 hash-chained immutable audit log (`lib/securityStore.ts`) verified via `verifyAuditChain()`.

---

## PoC Verification

All controls were verified against the live Express server running on port `3000` (`server.ts`) after clean compilation (`vite build`) and TypeScript verification (`tsc --noEmit`):

1. **Security Headers, Rate-Limit Headers & API Versioning (`/api/v1/*`)**:
   - `GET http://127.0.0.1:3000/api/v1/security/status` returned `200 OK` with `Strict-Transport-Security`, `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-API-Version: v1`, and `X-RateLimit-Limit: 100`.
2. **CORS Allowlist Rejection**:
   - `GET /api/v1/market/quote` with `Origin: https://evil.example.com` returned `403 Forbidden`.
3. **Authentication, Email Verification, and 2FA Enrollment**:
   - Registered a `pro` (`role: "trader"`) account via `POST /api/v1/auth/register` (`201 Created`) and verified email via `POST /api/v1/auth/verify-email` (`200 OK`).
   - Enrolled TOTP 2FA via `POST /api/v1/auth/2fa/setup` and confirmed with a live RFC-6238 6-digit code via `POST /api/v1/auth/2fa/verify` (`200 OK`, `totpEnabled: true`).
4. **High-Value Trade (`> $1,000`) 2FA Gate & Immutable Audit Hash Chain**:
   - Submitting `POST /api/v1/trading/orders` for `0.10` lots at `$3,705` (`$37,050` notional) without `totpCode` returned `403 Forbidden` with `{ requires2FA: true }`.
   - Resubmitting with a valid `totpCode` returned `201 Created` (`auditId: aud_8c4738ec229a`, `notionalUsd: 37050`) and appended a SHA-256-linked entry (`auditChainValid: true`).
5. **Trading IP Whitelist Enforcement**:
   - Configuring `PUT /api/v1/security/ip-whitelist` to `["203.0.113.99/32"]` caused subsequent `POST /api/v1/trading/orders` requests from `127.0.0.1` to return `403 Forbidden` with a logged `TRADING_IP_BLOCKED` audit entry.
6. **5-Attempt Account Lockout**:
   - Sending 6 consecutive invalid password attempts to `POST /api/v1/auth/login` produced HTTP statuses `401, 401, 401, 401, 423, 423`, locking the target email on attempt #5.
7. **GDPR Data Export & Right to Erasure**:
   - `GET /api/v1/compliance/export` returned `200 OK` with the user's GDPR Article 20 JSON bundle (`8` linked audit entries).
   - `DELETE /api/v1/compliance/account` with `{ "confirmation": "DELETE" }` returned `200 OK` (`{ ok: true }`), revoking active tokens and purging account PII.
8. **Dependency Audit Note**:
   - `bun audit` verified the direct `ws@^8.23.2` WebSocket server package is patched (`>=8.23.0`); one transitive `ws@8.21.3` advisory inside `@google/genai` and `socket.io-client` remains isolated to upstream SDK transitive trees.
