import { describe, expect, it } from 'vitest';
import {
  computeTotpCode,
  decryptSecret,
  encryptSecret,
  generateTotpSecret,
  sanitizeInputValue,
  verifyTotpCode,
} from '@/lib/cryptoVault';
import {
  checkAuthRateLimit,
  getAccountLockoutStatus,
  isIpAllowedForTrading,
  recordAuthFailure,
  recordSecurityAudit,
  setUserIpWhitelist,
  verifyAuditChain,
} from '@/lib/securityStore';
import {
  authenticateUser,
  deleteUserAccount,
  enableUser2FA,
  hashPassword,
  registerUser,
  setupUser2FA,
  verifyUserEmail,
} from '@/lib/authServer';

describe('Crypto Vault & Input Sanitization', () => {
  it('encrypts and decrypts secrets with AES-256-GCM and rejects tampering', () => {
    const plaintext = 'ctrader_super_secret_token_2026';
    const blob = encryptSecret(plaintext);

    expect(blob.alg).toBe('aes-256-gcm');
    expect(blob.ciphertext).not.toContain(plaintext);
    expect(decryptSecret(blob)).toBe(plaintext);

    const tampered = { ...blob, tag: Buffer.from('badtag0000000000').toString('base64') };
    expect(() => decryptSecret(tampered)).toThrow();
  });

  it('generates valid RFC 6238 TOTP secrets and verifies 6-digit tokens', () => {
    const secret = generateTotpSecret();
    const code = computeTotpCode(secret);

    expect(code).toMatch(/^\d{6}$/);
    expect(verifyTotpCode(secret, code)).toBe(true);
    expect(verifyTotpCode(secret, '000000')).toBe(
      code === '000000'
    );
  });

  it('sanitizes XSS vectors and prototype/operator keys while preserving passwords', () => {
    const sanitized = sanitizeInputValue({
      name: '<script>alert(1)</script>Trader',
      bio: 'javascript:evil()\0',
      password: '<script>Keep#123</script>',
      $ne: 'injection',
    }) as Record<string, unknown>;

    expect(sanitized['name']).toBe('Trader');
    expect(sanitized['bio']).toBe('evil()');
    expect(sanitized['password']).toBe('<script>Keep#123</script>');
    expect('$ne' in sanitized).toBe(false);
  });
});

describe('Security Store: Rate Limiting, Lockout, Audit Chain & IP Whitelist', () => {
  it('enforces 10 auth requests per 15 min per IP', () => {
    const testIp = '198.51.100.42';
    for (let i = 0; i < 10; i += 1) {
      expect(checkAuthRateLimit(testIp).allowed).toBe(true);
    }
    const blocked = checkAuthRateLimit(testIp);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('locks account on 5 consecutive failed attempts', () => {
    const email = `lockout_${Date.now()}@aurumdesk.io`;
    for (let i = 0; i < 4; i += 1) {
      const r = recordAuthFailure({ email, ip: '127.0.0.1', reason: 'bad_pw' });
      expect(r.locked).toBe(false);
    }
    const fifth = recordAuthFailure({ email, ip: '127.0.0.1', reason: 'bad_pw' });
    expect(fifth.locked).toBe(true);
    expect(getAccountLockoutStatus(email).locked).toBe(true);
  });

  it('maintains valid SHA-256 hash chain across audit log records', () => {
    recordSecurityAudit({
      category: 'trade',
      action: 'TEST_ORDER_AUTHORIZED',
      actorId: 'usr_test',
      ip: '127.0.0.1',
      metadata: { symbol: 'XAUUSD', notionalUsd: 3705 },
    });

    const verification = verifyAuditChain();
    expect(verification.valid).toBe(true);
    expect(verification.totalChecked).toBeGreaterThanOrEqual(1);
  });

  it('matches CIDR and exact IP rules for trading whitelist', () => {
    const uid = 'usr_ip_test';
    setUserIpWhitelist(uid, ['203.0.113.0/24']);

    expect(isIpAllowedForTrading(uid, '203.0.113.55')).toBe(true);
    expect(isIpAllowedForTrading(uid, '198.51.100.10')).toBe(false);

    setUserIpWhitelist(uid, []);
    expect(isIpAllowedForTrading(uid, '198.51.100.10')).toBe(true);
  });
});

describe('Auth Server: Bcrypt Cost 12, Mandatory 2FA & GDPR Deletion', () => {
  it('hashes passwords with bcrypt cost 12 and enforces 2FA on login when enabled', async () => {
    const hash = await hashPassword('AurumStrong#2026');
    expect(hash).toMatch(/^\$2[aby]\$12\$/);

    const email = `trader_${Date.now()}@aurumdesk.io`;
    const reg = await registerUser({
      email,
      password: 'AurumStrong#2026',
      name: 'CI Trader',
      username: 'citrader',
      subscription: 'pro',
    });
    expect(reg.user.mandatory2faRequired).toBe(true);

    const verified = verifyUserEmail(email, reg.verificationCodePreview);
    expect(verified.accessToken).toBeTruthy();

    const setup = setupUser2FA(reg.user.id);
    const code = computeTotpCode(setup.secret);
    const enabledUser = enableUser2FA(reg.user.id, code);
    expect(enabledUser.totpEnabled).toBe(true);

    const challenge = await authenticateUser(email, 'AurumStrong#2026');
    expect(challenge.requires2FA).toBe(true);

    const fullAuth = await authenticateUser(email, 'AurumStrong#2026', {
      totpCode: computeTotpCode(setup.secret),
    });
    expect(fullAuth.requires2FA).toBe(false);
    if (!fullAuth.requires2FA) {
      expect(fullAuth.accessToken).toBeTruthy();
    }

    expect(deleteUserAccount(reg.user.id)).toBe(true);
  });
});
