/**
 * Cron path exemption — memastikan /api/v1/cron tidak masuk session gate.
 * Auth cron tetap di handler via x-cron-secret (lihat cron-auth.test.ts).
 */
import { describe, expect, it } from 'bun:test';
import {
  isCronApiPath,
  isPublicMobileLogin,
  isSessionProtectedPath,
} from '@/infrastructure/auth/protected-paths';

describe('isCronApiPath / isSessionProtectedPath', () => {
  it('mengenali path cron penugasan', () => {
    expect(isCronApiPath('/api/v1/cron/penugasan/open-cycles')).toBe(true);
    expect(isCronApiPath('/api/v1/cron/penugasan/close-cycles')).toBe(true);
    expect(isCronApiPath('/api/v1/cron')).toBe(true);
  });

  it('bukan cron untuk domain API biasa', () => {
    expect(isCronApiPath('/api/v1/aktivitas')).toBe(false);
    expect(isCronApiPath('/api/v1/iku')).toBe(false);
    expect(isCronApiPath('/dashboard')).toBe(false);
    expect(isCronApiPath('/api/v1/cron-malicious')).toBe(false);
  });

  it('hanya mengecualikan POST login mobile', () => {
    expect(isPublicMobileLogin('/api/v1/auth/login', 'POST')).toBe(true);
    expect(isPublicMobileLogin('/api/v1/auth/login', 'GET')).toBe(false);
    expect(isPublicMobileLogin('/api/v1/auth/me', 'POST')).toBe(false);
  });

  it('cron dan sync dikecualikan dari session-protected paths', () => {
    expect(isSessionProtectedPath('/api/v1/cron/penugasan/open-cycles')).toBe(false);
    expect(isSessionProtectedPath('/api/v1/sync/tim/keanggotaan/snapshot')).toBe(false);
    expect(isSessionProtectedPath('/api/v1/aktivitas')).toBe(true);
    expect(isSessionProtectedPath('/dashboard')).toBe(true);
    expect(isSessionProtectedPath('/login')).toBe(false);
  });
});
