import { describe, expect, it, vi } from 'bun:test';
import { EvidenceStorageError } from '@/core/ports/EvidenceStorage';
import type { GoogleDriveConnectionRecord } from '@/core/repositories/IGoogleDriveConnectionRepository';
import {
  AccessTokenCache,
  DRIVE_ROOT_FOLDER_NAME,
  GoogleDriveEvidenceStorage,
  numberedFileName,
  sanitizeFolderName,
} from '@/infrastructure/google/google-drive-evidence-storage';
import { GoogleOAuthError } from '@/infrastructure/google/google-oauth-client';
import { TokenCipher } from '@/infrastructure/google/token-cipher';
import { DriveApiError } from '@/infrastructure/google/google-drive-client';

const cipher = new TokenCipher(Buffer.alloc(32, 3));

function connection(overrides: Partial<GoogleDriveConnectionRecord> = {}): GoogleDriveConnectionRecord {
  return {
    id: 'conn-1', pegawaiId: 'p1', googleSub: 'sub', googleEmail: 'a@bps.go.id',
    refreshTokenEncrypted: cipher.encrypt('rt', 'gdrive-refresh-token'), scope: 'drive.file',
    rootFolderId: null, status: 'ACTIVE', lastErrorCode: null, connectedAt: new Date(), ...overrides,
  };
}

function setup(conn: GoogleDriveConnectionRecord | null = connection()) {
  const connections = {
    findActiveByPegawai: vi.fn().mockResolvedValue(conn),
    replaceActive: vi.fn(), revoke: vi.fn(),
    markError: vi.fn().mockResolvedValue(undefined),
    findHolderOfAccount: vi.fn(), findIneligiblePegawaiIds: vi.fn().mockResolvedValue([]),
    setRootFolder: vi.fn().mockResolvedValue(undefined),
  };
  const oauth = { refreshAccessToken: vi.fn().mockResolvedValue({ accessToken: 'at', expiresInSeconds: 3600 }) };
  const drive = {
    folderExists: vi.fn().mockResolvedValue(true),
    findFolder: vi.fn().mockResolvedValue(null),
    fileNameTaken: vi.fn().mockResolvedValue(false),
    createFolder: vi.fn().mockImplementation(async (_t: string, name: string) => `id:${name}`),
    uploadFile: vi.fn().mockResolvedValue({ id: 'file-1', webViewLink: 'https://drive.google.com/file/d/file-1/view' }),
    shareAnyoneReader: vi.fn().mockResolvedValue(undefined),
    deleteFile: vi.fn().mockResolvedValue(undefined),
  };
  const storage = new GoogleDriveEvidenceStorage({
    connections, oauth: oauth as never, drive: drive as never, cipher, tokenCache: new AccessTokenCache(), now: () => 1_000_000,
  });
  return { storage, connections, oauth, drive };
}

const file = { bytes: new Uint8Array([1]), mimeType: 'application/pdf', fileName: 'A1 - Laporan.pdf' };

describe('GoogleDriveEvidenceStorage', () => {
  it('membuat folder induk dan folder bertingkat, mengunggah, lalu membagikan lihat saja', async () => {
    const { storage, connections, drive, oauth } = setup();
    const stored = await storage.store({ pegawaiId: 'p1', file, folderPath: ['Periode 2026', 'Tim/IPDS'] });
    expect(stored).toEqual({ fileId: 'file-1', webViewLink: 'https://drive.google.com/file/d/file-1/view' });
    expect(oauth.refreshAccessToken).toHaveBeenCalledWith('rt');
    expect(drive.createFolder).toHaveBeenNthCalledWith(1, 'at', DRIVE_ROOT_FOLDER_NAME, null);
    expect(connections.setRootFolder).toHaveBeenCalledWith('conn-1', `id:${DRIVE_ROOT_FOLDER_NAME}`);
    expect(drive.createFolder).toHaveBeenNthCalledWith(3, 'at', 'Tim-IPDS', 'id:Periode 2026');
    expect(drive.uploadFile).toHaveBeenCalledWith('at', expect.objectContaining({ parentId: 'id:Tim-IPDS', name: 'A1 - Laporan.pdf' }));
    expect(drive.shareAnyoneReader).toHaveBeenCalledWith('at', 'file-1');

    // Panggilan kedua memakai access token dari cache dan folder yang sudah ada.
    drive.findFolder.mockResolvedValue('existing');
    await storage.store({ pegawaiId: 'p1', file, folderPath: ['Periode 2026'] });
    expect(oauth.refreshAccessToken).toHaveBeenCalledTimes(1);
  });

  it('memakai folder induk yang tersimpan bila masih ada', async () => {
    const { storage, drive } = setup(connection({ rootFolderId: 'root-ok' }));
    await storage.store({ pegawaiId: 'p1', file, folderPath: [] });
    expect(drive.createFolder).not.toHaveBeenCalled();
    expect(drive.uploadFile).toHaveBeenCalledWith('at', expect.objectContaining({ parentId: 'root-ok' }));
  });

  it('menolak bila belum terhubung atau koneksi berstatus ERROR', async () => {
    await expect(setup(null).storage.store({ pegawaiId: 'p1', file, folderPath: [] })).rejects.toMatchObject({ reason: 'NOT_CONNECTED' });
    await expect(setup(connection({ refreshTokenEncrypted: null })).storage.store({ pegawaiId: 'p1', file, folderPath: [] }))
      .rejects.toMatchObject({ reason: 'NOT_CONNECTED' });
    await expect(setup(connection({ status: 'ERROR' })).storage.store({ pegawaiId: 'p1', file, folderPath: [] }))
      .rejects.toMatchObject({ reason: 'RECONNECT_REQUIRED' });
  });

  it('menandai koneksi ERROR saat invalid_grant atau token tidak terbaca', async () => {
    const revoked = setup();
    revoked.oauth.refreshAccessToken.mockRejectedValue(new GoogleOAuthError('invalid_grant'));
    await expect(revoked.storage.store({ pegawaiId: 'p1', file, folderPath: [] })).rejects.toMatchObject({ reason: 'RECONNECT_REQUIRED' });
    expect(revoked.connections.markError).toHaveBeenCalledWith('conn-1', 'invalid_grant');

    const unreadable = setup(connection({ refreshTokenEncrypted: 'v1.rusak.rusak.rusak' }));
    await expect(unreadable.storage.store({ pegawaiId: 'p1', file, folderPath: [] })).rejects.toMatchObject({ reason: 'RECONNECT_REQUIRED' });
    expect(unreadable.connections.markError).toHaveBeenCalledWith('conn-1', 'token_unreadable');

    const flaky = setup();
    flaky.oauth.refreshAccessToken.mockRejectedValue(new GoogleOAuthError('server_error'));
    await expect(flaky.storage.store({ pegawaiId: 'p1', file, folderPath: [] })).rejects.toMatchObject({ reason: 'UPSTREAM_ERROR' });
    expect(flaky.connections.markError).not.toHaveBeenCalled();
  });

  it('menghapus berkas bila izin berbagi gagal dan memetakan galat Drive ke UPSTREAM_ERROR', async () => {
    const { storage, drive } = setup(connection({ rootFolderId: 'root-ok' }));
    drive.shareAnyoneReader.mockRejectedValue(new DriveApiError(403, 'x'));
    const error = await storage.store({ pegawaiId: 'p1', file, folderPath: [] }).catch((e) => e);
    expect(error).toBeInstanceOf(EvidenceStorageError);
    expect(error.reason).toBe('UPSTREAM_ERROR');
    expect(drive.deleteFile).toHaveBeenCalledWith('at', 'file-1');
  });

  it('memberi nomor bila nama berkas sudah ada di folder yang sama', async () => {
    const { storage, drive } = setup(connection({ rootFolderId: 'root-ok' }));
    drive.fileNameTaken.mockImplementation(async (_t: string, name: string) => name !== 'A1 - Laporan (3).pdf');
    await storage.store({ pegawaiId: 'p1', file, folderPath: [] });
    expect(drive.fileNameTaken).toHaveBeenCalledWith('at', 'A1 - Laporan.pdf', 'root-ok');
    expect(drive.uploadFile).toHaveBeenCalledWith('at', expect.objectContaining({ name: 'A1 - Laporan (3).pdf' }));

    drive.fileNameTaken.mockResolvedValue(true);
    await storage.store({ pegawaiId: 'p1', file, folderPath: [] });
    expect(drive.uploadFile).toHaveBeenLastCalledWith('at', expect.objectContaining({ name: 'A1 - Laporan (1000000).pdf' }));
    expect(numberedFileName('tanpa-ekstensi', 2)).toBe('tanpa-ekstensi (2)');
  });

  it('menghapus berkas lewat remove', async () => {
    const { storage, drive } = setup();
    await storage.remove({ pegawaiId: 'p1', fileId: 'file-9' });
    expect(drive.deleteFile).toHaveBeenCalledWith('at', 'file-9');
  });

  it('membersihkan nama folder', () => {
    expect(sanitizeFolderName('  a / b \\ c  ')).toBe('a - b - c');
    expect(sanitizeFolderName('baris\nbaru\ttab')).toBe('baris baru tab');
    expect(sanitizeFolderName('   ')).toBe('Tanpa nama');
    expect(sanitizeFolderName('x'.repeat(150))).toHaveLength(100);
  });

  it('cache token menghormati masa berlaku', () => {
    const cache = new AccessTokenCache();
    cache.set('c', 'tok', 200_000);
    expect(cache.get('c', 100_000)).toBe('tok');
    expect(cache.get('c', 150_000)).toBeNull();
    cache.delete('c');
    expect(cache.get('c', 0)).toBeNull();
  });
});
