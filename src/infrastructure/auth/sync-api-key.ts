/**
 * Modul: hash dan format kunci Sync API.
 * Hash SHA-256; plaintext tidak disimpan. Jangan log nilai kunci.
 */
import { createHash, randomBytes, timingSafeEqual } from 'crypto';

export const SYNC_API_SCOPE_TIM_READ = 'tim:read';
const KEY_PREFIX = 'knr_';

export function hashSyncApiKey(plaintext: string): string {
  return createHash('sha256').update(plaintext, 'utf8').digest('hex');
}

export function generateSyncApiKey(): { plaintext: string; prefix: string; hash: string } {
  const plaintext = `${KEY_PREFIX}${randomBytes(24).toString('hex')}`;
  return { plaintext, prefix: plaintext.slice(0, 12), hash: hashSyncApiKey(plaintext) };
}

export function hashesEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function parseBearerToken(header: string | null): string | null {
  if (!header) return null;
  const match = header.match(/^Bearer\s+(\S+)$/i);
  return match?.[1] ?? null;
}
