import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'fs';
import { join } from 'path';
import {
  generateSyncApiKey,
  hashesEqual,
  hashSyncApiKey,
  parseBearerToken,
} from '@/infrastructure/auth/sync-api-key';
import { SyncTimMembershipSnapshotSchema } from '@/shared/validations/sync-api.validation';
import { isSessionProtectedPath, isSyncApiPath } from '@/infrastructure/auth/protected-paths';

describe('kunci Sync API', () => {
  it('menghasilkan hash yang bisa diverifikasi dan menolak Bearer kosong', () => {
    const key = generateSyncApiKey();
    expect(key.plaintext.startsWith('knr_')).toBe(true);
    expect(hashesEqual(hashSyncApiKey(key.plaintext), key.hash)).toBe(true);
    expect(parseBearerToken(null)).toBeNull();
    expect(parseBearerToken(`Bearer ${key.plaintext}`)).toBe(key.plaintext);
  });
});

describe('path Sync API', () => {
  it('dikecualikan dari session gate', () => {
    expect(isSyncApiPath('/api/v1/sync/tim/keanggotaan/snapshot')).toBe(true);
    expect(isSessionProtectedPath('/api/v1/sync/tim/keanggotaan/snapshot')).toBe(false);
    expect(isSessionProtectedPath('/api/v1/tim')).toBe(true);
  });
});

describe('contoh payload snapshot', () => {
  it('lolos skema route', () => {
    const raw = JSON.parse(
      readFileSync(join(process.cwd(), 'tests/fixtures/sync/tim-keanggotaan-snapshot.example.json'), 'utf8'),
    );
    expect(SyncTimMembershipSnapshotSchema.parse(raw).items).toHaveLength(1);
  });
});
