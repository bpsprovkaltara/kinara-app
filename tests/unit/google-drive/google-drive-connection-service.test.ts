import { describe, expect, it, vi } from 'bun:test';
import {
  DEFAULT_RETURN_TO,
  GoogleDriveConnectionService,
  safeReturnTo,
  withOutcome,
} from '@/application/services/google-drive-connection-service';
import type { GoogleDriveConnectionRecord } from '@/core/repositories/IGoogleDriveConnectionRepository';
import { AccessTokenCache } from '@/infrastructure/google/google-drive-evidence-storage';
import { GoogleOAuthError } from '@/infrastructure/google/google-oauth-client';
import { TokenCipher } from '@/infrastructure/google/token-cipher';

const cipher = new TokenCipher(Buffer.alloc(32, 9));
const DRIVE = 'https://www.googleapis.com/auth/drive.file';

function record(overrides: Partial<GoogleDriveConnectionRecord> = {}): GoogleDriveConnectionRecord {
  return {
    id: 'conn-1', pegawaiId: 'p1', googleSub: 'sub-1', googleEmail: 'a@bps.go.id',
    refreshTokenEncrypted: cipher.encrypt('old-rt', 'gdrive-refresh-token'), scope: DRIVE, rootFolderId: null,
    status: 'ACTIVE', lastErrorCode: null, connectedAt: new Date('2026-12-24T00:00:00Z'), ...overrides,
  };
}

function setup(now = 1_000_000) {
  const connections = {
    findActiveByPegawai: vi.fn().mockResolvedValue(null),
    replaceActive: vi.fn().mockResolvedValue({ connection: record(), previous: null }),
    markError: vi.fn(), setRootFolder: vi.fn(),
    findHolderOfAccount: vi.fn().mockResolvedValue(null),
    findIneligiblePegawaiIds: vi.fn().mockResolvedValue([]),
    revoke: vi.fn().mockResolvedValue(undefined),
  };
  const oauth = {
    authorizationUrl: vi.fn().mockReturnValue('https://accounts.google.com/o/oauth2/v2/auth?x=1'),
    exchangeCode: vi.fn().mockResolvedValue({ accessToken: 'at', expiresInSeconds: 3600, refreshToken: 'new-rt', scope: `openid email ${DRIVE}`, idToken: 'id' }),
    parseIdToken: vi.fn().mockReturnValue({ sub: 'sub-1', email: 'a@bps.go.id' }),
    revoke: vi.fn().mockResolvedValue(true),
  };
  const tokenCache = new AccessTokenCache();
  const clock = { now };
  const service = new GoogleDriveConnectionService({ connections, oauth: oauth as never, cipher, tokenCache, now: () => clock.now });
  return { service, connections, oauth, tokenCache, clock };
}

async function started(service: GoogleDriveConnectionService, returnTo = '/task?tab=papan') {
  const { stateCookie } = service.startConnect('p1', returnTo);
  const state = (service as unknown as { deps: { oauth: { authorizationUrl: ReturnType<typeof vi.fn> } } })
    .deps.oauth.authorizationUrl.mock.calls.at(-1)![0].state as string;
  return { stateCookie, state };
}

describe('safeReturnTo dan withOutcome', () => {
  it('hanya menerima path relatif Kinara', () => {
    expect(safeReturnTo('/task?x=1')).toBe('/task?x=1');
    for (const bad of [null, '', 'https://evil.test', '//evil.test', '/\\evil.test', '/a\nb', `/${'x'.repeat(600)}`]) {
      expect(safeReturnTo(bad)).toBe(DEFAULT_RETURN_TO);
    }
    expect(withOutcome('/task?tab=papan#a', 'terhubung')).toBe('/task?tab=papan&drive=terhubung#a');
  });
});

describe('GoogleDriveConnectionService', () => {
  it('melaporkan status koneksi', async () => {
    const { service, connections } = setup();
    expect(await service.status('p1')).toEqual({ connected: false, status: null, googleEmail: null, connectedAt: null });
    connections.findActiveByPegawai.mockResolvedValue(record({ status: 'ERROR' }));
    expect(await service.status('p1')).toEqual({
      connected: false, status: 'ERROR', googleEmail: 'a@bps.go.id', connectedAt: '2026-12-24T00:00:00.000Z',
    });
  });

  it('menyelesaikan koneksi dengan state yang cocok dan menyimpan token terenkripsi', async () => {
    const { service, connections, oauth } = setup();
    const { stateCookie, state } = await started(service);
    const result = await service.completeConnect({ pegawaiId: 'p1', stateCookie, state, code: 'kode', error: null });
    expect(result).toEqual({ outcome: 'terhubung', redirectTo: '/task?tab=papan&drive=terhubung' });
    expect(oauth.exchangeCode).toHaveBeenCalledWith('kode', expect.any(String));
    const saved = connections.replaceActive.mock.calls[0][0];
    expect(saved).toMatchObject({ pegawaiId: 'p1', googleSub: 'sub-1', googleEmail: 'a@bps.go.id' });
    expect(cipher.decrypt(saved.refreshTokenEncrypted, 'gdrive-refresh-token')).toBe('new-rt');
    expect(oauth.revoke).not.toHaveBeenCalled();
  });

  it('mencabut token akun Google lama hanya bila akunnya berbeda', async () => {
    const same = setup();
    same.connections.replaceActive.mockResolvedValue({ connection: record(), previous: { googleSub: 'sub-1', refreshTokenEncrypted: record().refreshTokenEncrypted } });
    let s = await started(same.service);
    await same.service.completeConnect({ pegawaiId: 'p1', stateCookie: s.stateCookie, state: s.state, code: 'k', error: null });
    expect(same.oauth.revoke).not.toHaveBeenCalled();

    const other = setup();
    other.connections.replaceActive.mockResolvedValue({ connection: record(), previous: { googleSub: 'sub-lama', refreshTokenEncrypted: record().refreshTokenEncrypted } });
    s = await started(other.service);
    await other.service.completeConnect({ pegawaiId: 'p1', stateCookie: s.stateCookie, state: s.state, code: 'k', error: null });
    expect(other.oauth.revoke).toHaveBeenCalledWith('old-rt');
  });

  it('tidak mencabut akun lama yang sudah dipegang pegawai lain saat penggantian selesai', async () => {
    const { service, connections, oauth } = setup();
    connections.replaceActive.mockResolvedValue({ connection: record(), previous: { googleSub: 'sub-lama', refreshTokenEncrypted: record().refreshTokenEncrypted } });
    connections.findHolderOfAccount.mockResolvedValue('p2');
    const s = await started(service);
    expect((await service.completeConnect({ pegawaiId: 'p1', stateCookie: s.stateCookie, state: s.state, code: 'k', error: null })).outcome).toBe('terhubung');
    expect(connections.findHolderOfAccount).toHaveBeenCalledWith('sub-lama');
    expect(oauth.revoke).not.toHaveBeenCalled();
  });

  it('menolak state hilang, berbeda, kedaluwarsa, atau milik pegawai lain tanpa menukar kode', async () => {
    const { service, oauth, clock } = setup();
    const { stateCookie, state } = await started(service);
    const cases = [
      { pegawaiId: 'p1', stateCookie: undefined, state },
      { pegawaiId: 'p1', stateCookie: 'rusak', state },
      { pegawaiId: 'p1', stateCookie, state: 'lain' },
      { pegawaiId: 'p1', stateCookie, state: null },
      { pegawaiId: 'p2', stateCookie, state },
    ];
    for (const c of cases) {
      expect((await service.completeConnect({ ...c, code: 'k', error: null })).outcome).toBe('gagal');
    }
    clock.now += 11 * 60 * 1000;
    expect((await service.completeConnect({ pegawaiId: 'p1', stateCookie, state, code: 'k', error: null })).redirectTo)
      .toBe('/task?drive=gagal');
    expect(oauth.exchangeCode).not.toHaveBeenCalled();
  });

  it('memetakan pembatalan, kode kosong, galat Google, dan izin Drive yang tidak dicentang', async () => {
    const { service, oauth, connections } = setup();
    const run = async (over: Partial<{ code: string | null; error: string | null }>) => {
      const s = await started(service, '/task');
      return (await service.completeConnect({ pegawaiId: 'p1', stateCookie: s.stateCookie, state: s.state, code: 'k', error: null, ...over })).outcome;
    };
    expect(await run({ error: 'access_denied' })).toBe('dibatalkan');
    expect(await run({ error: 'server_error' })).toBe('gagal');
    expect(await run({ code: null })).toBe('gagal');

    oauth.exchangeCode.mockRejectedValueOnce(new GoogleOAuthError('invalid_grant'));
    expect(await run({})).toBe('gagal');

    oauth.exchangeCode.mockResolvedValueOnce({ accessToken: 'at', expiresInSeconds: 1, refreshToken: 'rt', scope: 'openid email', idToken: 'id' });
    expect(await run({})).toBe('izin-kurang');
    expect(oauth.revoke).toHaveBeenLastCalledWith('rt');

    oauth.exchangeCode.mockResolvedValueOnce({ accessToken: 'at', expiresInSeconds: 1, refreshToken: null, scope: DRIVE, idToken: 'id' });
    expect(await run({})).toBe('gagal');
    expect(oauth.revoke).toHaveBeenLastCalledWith('at');
    expect(connections.replaceActive).not.toHaveBeenCalled();
  });

  it('memutus semua pegawai nonaktif walau salah satunya gagal', async () => {
    const { service, connections } = setup();
    connections.findIneligiblePegawaiIds.mockResolvedValue(['p1', 'p2', 'p3']);
    connections.findActiveByPegawai.mockImplementation(async (id: string) => record({ id: `conn-${id}`, pegawaiId: id }));
    connections.revoke.mockRejectedValueOnce(new Error('db'));
    expect(await service.disconnectIneligible()).toEqual({ failed: 1 });
    expect(connections.revoke.mock.calls.map(([id]) => id)).toEqual(['conn-p1', 'conn-p2', 'conn-p3']);
  });

  it('memutus koneksi: revoke di Google, hapus token, kosongkan cache', async () => {
    const { service, connections, oauth, tokenCache } = setup();
    expect(await service.disconnect('p1')).toBe(false);
    connections.findActiveByPegawai.mockResolvedValue(record());
    tokenCache.set('conn-1', 'at', Number.MAX_SAFE_INTEGER);
    expect(await service.disconnect('p1')).toBe(true);
    expect(oauth.revoke).toHaveBeenCalledWith('old-rt');
    expect(connections.revoke).toHaveBeenCalledWith('conn-1');
    expect(tokenCache.get('conn-1', 0)).toBeNull();

    connections.findActiveByPegawai.mockResolvedValue(record({ refreshTokenEncrypted: null }));
    expect(await service.disconnect('p1')).toBe(true);
    expect(oauth.revoke).toHaveBeenCalledTimes(1);
  });
});
