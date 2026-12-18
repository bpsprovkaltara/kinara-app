/**
 * Verifikasi fail-closed + timing-safe match untuk header x-cron-secret.
 */
import { afterEach, describe, expect, it } from 'bun:test';
import { isValidCronSecret } from '@/interface-adapters/http/cron-auth';

describe('isValidCronSecret', () => {
  const prev = process.env.CRON_SECRET;

  afterEach(() => {
    if (prev === undefined) {
      delete process.env.CRON_SECRET;
    } else {
      process.env.CRON_SECRET = prev;
    }
  });

  it('false bila CRON_SECRET tidak diset (fail-closed)', () => {
    delete process.env.CRON_SECRET;
    expect(isValidCronSecret('anything')).toBe(false);
  });

  it('false bila header kosong/null', () => {
    process.env.CRON_SECRET = 'test-cron-secret';
    expect(isValidCronSecret(null)).toBe(false);
    expect(isValidCronSecret(undefined)).toBe(false);
    expect(isValidCronSecret('')).toBe(false);
  });

  it('false bila secret salah atau panjang beda', () => {
    process.env.CRON_SECRET = 'test-cron-secret';
    expect(isValidCronSecret('wrong-secret')).toBe(false);
    expect(isValidCronSecret('short')).toBe(false);
  });

  it('true bila secret cocok persis (secret-only auth)', () => {
    process.env.CRON_SECRET = 'test-cron-secret';
    expect(isValidCronSecret('test-cron-secret')).toBe(true);
  });
});
