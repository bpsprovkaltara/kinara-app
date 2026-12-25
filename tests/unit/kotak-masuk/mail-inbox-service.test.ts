import { describe, expect, it, vi } from 'bun:test';
import { MailInboxService } from '@/application/services/mail-inbox-service';
import { MailboxError } from '@/core/ports/MailboxGateway';
import type { MailInboxConnectionRecord } from '@/core/repositories/IMailInboxConnectionRepository';
import { TokenCipher } from '@/infrastructure/google/token-cipher';

const cipher = new TokenCipher(Buffer.alloc(32, 4));

function record(overrides: Partial<MailInboxConnectionRecord> = {}): MailInboxConnectionRecord {
  return {
    id: 'conn-1', pegawaiId: 'p1', username: 'pegawai@bps.go.id',
    passwordEncrypted: cipher.encrypt('rahasia', 'mail-inbox-password'),
    status: 'ACTIVE', lastErrorCode: null, connectedAt: new Date('2026-12-25T00:00:00Z'), ...overrides,
  };
}

function setup(existing: MailInboxConnectionRecord | null = record(), allowedDomain: string | null = 'bps.go.id') {
  const connections = {
    findActiveByPegawai: vi.fn().mockResolvedValue(existing),
    replaceActive: vi.fn(async (input: { username: string; passwordEncrypted: string }) => record({ username: input.username, passwordEncrypted: input.passwordEncrypted })),
    markError: vi.fn().mockResolvedValue(undefined),
    markActive: vi.fn().mockResolvedValue(undefined),
    revoke: vi.fn().mockResolvedValue(undefined),
  };
  const gateway = {
    verify: vi.fn().mockResolvedValue(undefined),
    list: vi.fn().mockResolvedValue({ items: [], total: 0, unreadCount: 0 }),
    read: vi.fn().mockResolvedValue({ uid: 1 }),
    attachment: vi.fn().mockResolvedValue({ filename: 'a.pdf', mimeType: 'application/pdf', content: new Uint8Array() }),
  };
  const service = new MailInboxService({ connections, gateway, cipher, allowedDomain });
  return { service, connections, gateway };
}

describe('MailInboxService.status', () => {
  it('melaporkan belum terhubung, aktif, dan galat tanpa membocorkan kata sandi', async () => {
    expect(await setup(null).service.status('p1')).toEqual({ connected: false, status: null, username: null, connectedAt: null, lastErrorCode: null });
    const active = await setup().service.status('p1');
    expect(active).toEqual({ connected: true, status: 'ACTIVE', username: 'pegawai@bps.go.id', connectedAt: '2026-12-25T00:00:00.000Z', lastErrorCode: null });
    expect(JSON.stringify(active)).not.toContain('passwordEncrypted');
    expect((await setup(record({ status: 'ERROR', lastErrorCode: 'AUTH_FAILED' })).service.status('p1')).connected).toBe(false);
  });
});

describe('MailInboxService.connect', () => {
  it('memverifikasi login lalu menyimpan kata sandi terenkripsi', async () => {
    const { service, connections, gateway } = setup(null);
    const status = await service.connect('p1', { username: ' Pegawai@BPS.go.id ', password: 'rahasia' });
    expect(gateway.verify).toHaveBeenCalledWith({ username: 'pegawai@bps.go.id', password: 'rahasia' });
    const saved = connections.replaceActive.mock.calls[0][0];
    expect(saved.pegawaiId).toBe('p1');
    expect(saved.passwordEncrypted).not.toContain('rahasia');
    expect(cipher.decrypt(saved.passwordEncrypted, 'mail-inbox-password')).toBe('rahasia');
    expect(status.connected).toBe(true);
  });

  it('menolak domain lain sebelum menghubungi server', async () => {
    const { service, gateway } = setup(null);
    await expect(service.connect('p1', { username: 'orang@gmail.com', password: 'x' })).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(gateway.verify).not.toHaveBeenCalled();
    const open = setup(null, null);
    await open.service.connect('p1', { username: 'orang@gmail.com', password: 'x' });
    expect(open.gateway.verify).toHaveBeenCalled();
  });

  it('login ditolak jadi galat validasi; server mati jadi galat aplikasi; tidak ada yang disimpan', async () => {
    const { service, connections, gateway } = setup(null);
    gateway.verify.mockRejectedValueOnce(new MailboxError('AUTH_FAILED', 'x'));
    await expect(service.connect('p1', { username: 'a@bps.go.id', password: 'salah' })).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    gateway.verify.mockRejectedValueOnce(new MailboxError('UNAVAILABLE', 'x'));
    await expect(service.connect('p1', { username: 'a@bps.go.id', password: 'x' })).rejects.toMatchObject({ code: 'APPLICATION_ERROR' });
    expect(connections.replaceActive).not.toHaveBeenCalled();
  });
});

describe('MailInboxService baca surel', () => {
  it('memakai kata sandi yang didekripsi dan menandai terbaca saat dibuka', async () => {
    const { service, gateway, connections } = setup();
    await service.list('p1', { page: 1, limit: 25, unreadOnly: false });
    expect(gateway.list).toHaveBeenCalledWith({ username: 'pegawai@bps.go.id', password: 'rahasia' }, { page: 1, limit: 25, unreadOnly: false });
    await service.read('p1', 7);
    expect(gateway.read).toHaveBeenCalledWith(expect.anything(), 7, { markSeen: true });
    await service.attachment('p1', 7, 2);
    expect(gateway.attachment).toHaveBeenCalledWith(expect.anything(), 7, 2);
    expect(connections.markActive).not.toHaveBeenCalled();
  });

  it('koneksi galat yang pulih ditandai aktif lagi', async () => {
    const { service, connections } = setup(record({ status: 'ERROR', lastErrorCode: 'UNAVAILABLE' }));
    await service.list('p1', { page: 1, limit: 25, unreadOnly: false });
    expect(connections.markActive).toHaveBeenCalledWith('conn-1');
  });

  it('belum terhubung → 404; kata sandi tak terbaca → minta hubungkan ulang', async () => {
    await expect(setup(null).service.list('p1', { page: 1, limit: 25, unreadOnly: false })).rejects.toMatchObject({ code: 'NOT_FOUND' });
    const broken = setup(record({ passwordEncrypted: 'v1.rusak' }));
    await expect(broken.service.read('p1', 1)).rejects.toMatchObject({ code: 'CONFLICT' });
    expect(broken.connections.markError).toHaveBeenCalledWith('conn-1', 'DECRYPT_FAILED');
    const empty = setup(record({ passwordEncrypted: null }));
    await expect(empty.service.read('p1', 1)).rejects.toMatchObject({ code: 'CONFLICT' });
    expect(empty.gateway.read).not.toHaveBeenCalled();
  });

  it('memetakan galat server surel ke galat aplikasi', async () => {
    const { service, gateway, connections } = setup();
    gateway.read.mockRejectedValueOnce(new MailboxError('AUTH_FAILED', 'x'));
    await expect(service.read('p1', 1)).rejects.toMatchObject({ code: 'CONFLICT' });
    expect(connections.markError).toHaveBeenCalledWith('conn-1', 'AUTH_FAILED');
    gateway.read.mockRejectedValueOnce(new MailboxError('NOT_FOUND', 'Surel tidak ditemukan'));
    await expect(service.read('p1', 1)).rejects.toMatchObject({ code: 'NOT_FOUND', message: 'Surel tidak ditemukan' });
    gateway.read.mockRejectedValueOnce(new MailboxError('TOO_LARGE', 'x'));
    await expect(service.read('p1', 1)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    gateway.read.mockRejectedValueOnce(new MailboxError('UNAVAILABLE', 'x'));
    await expect(service.read('p1', 1)).rejects.toMatchObject({ code: 'APPLICATION_ERROR' });
    gateway.read.mockRejectedValueOnce(new TypeError('bug'));
    await expect(service.read('p1', 1)).rejects.toBeInstanceOf(TypeError);
  });
});

describe('MailInboxService.disconnect', () => {
  it('mencabut koneksi aktif; tanpa koneksi mengembalikan false', async () => {
    const { service, connections } = setup();
    expect(await service.disconnect('p1')).toBe(true);
    expect(connections.revoke).toHaveBeenCalledWith('conn-1');
    expect(await setup(null).service.disconnect('p1')).toBe(false);
  });
});
