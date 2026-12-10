# Settings & Broker Integration

Customize execution defaults, connect your live or demo cTrader Open API account, harden authentication security, and manage GDPR compliance under **Settings**.

## Broker Connection (cTrader Open API)

AurumDesk streams live Spot Gold (`XAUUSD`) prices and account balances directly from your cTrader Open API credentials:

1. Open **Settings -> Broker & API Integration**.
2. Select **Demo** or **Live** environment (`CTRADER_ENV`).
3. Enter your **Client ID**, **Client Secret**, **Access Token**, **Refresh Token**, and **Account ID**.
4. Click **Save & Test cTrader Feed**. Credentials are encrypted at rest with **AES-256-GCM** using your server master key and never exposed back to client scripts.

## Trading Defaults & Preferences

- **Default Lot Size**: Pre-fills Quick Trade tickets (for example, `0.10` or `0.50` lots).
- **Max Risk Percent**: Caps suggested position sizing (`0.5%` – `2.0%` recommended).
- **Order Confirmation Modal**: Require explicit confirmation before submitting market orders.
- **Theme Switch**: Toggle between obsidian **Dark Mode** and high-contrast **Light Mode** from the top bar or Settings.

## Security, 2FA & IP Whitelist

Protect capital against unauthorized API or session access:

- **Mandatory 2FA (TOTP)**: Scan the QR/Base32 secret in Google Authenticator or 1Password and verify a 6-digit code. Trades above `$1,000` notional enforce fresh TOTP verification.
- **IP Whitelist**: Restrict order placement to trusted static IPv4 addresses or CIDR blocks (for example, `203.0.113.0/24`).
- **Rate Limits & Account Lockout**: Authentication endpoints lock accounts after `5` consecutive failed login attempts and enforce strict per-IP quotas.

## GDPR Privacy, Data Export & Deletion

Under GDPR Articles 17 and 20, manage your personal records anytime under **Settings -> Security & Compliance**:

- **Export Account Archive (JSON)**: Downloads profile details, audit logs, security settings, and copy-trading history.
- **Right to Erasure**: Permanently purges user records, revokes active JWT cookies, and logs an immutable anonymized erasure proof.
