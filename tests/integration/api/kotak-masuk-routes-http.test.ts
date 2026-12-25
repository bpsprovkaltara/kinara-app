/**
 * HTTP Kotak Masuk: feature switch, koneksi IMAP (kata sandi terenkripsi), daftar,
 * isi, lampiran, dan pemutusan. Gateway IMAP diganti tiruan — tidak ada koneksi jaringan.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'bun:test';
import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { createActor, createOrgFixture, invoke, sessionFor, type Actor, type OrgFixture, type RouteHandler } from '../../utils/route-harness';
import { deleteAllTestData } from '../../utils/delete-all-test-data';
import { MailboxError, type MailboxCredentials } from '@/core/ports/MailboxGateway';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));

/** Server IMAP tiruan: satu akun, dua surel, satu lampiran. */
const imap = {
  password: 'sandi-benar',
  down: false,
  logins: [] as MailboxCredentials[],
  seen: new Set<number>([10]),
  reset() {
    this.password = 'sandi-benar';
    this.down = false;
    this.logins = [];
    this.seen = new Set([10]);
  },
  check(credentials: MailboxCredentials) {
    this.logins.push(credentials);
    if (this.down) throw new MailboxError('UNAVAILABLE', 'down');
    if (credentials.password !== this.password) throw new MailboxError('AUTH_FAILED', 'ditolak');
  },
};

vi.mock('@/infrastructure/mail/imap-mailbox-gateway', () => ({
  ImapMailboxGateway: class {
    async verify(credentials: MailboxCredentials) {
      imap.check(credentials);
    }
    async list(credentials: MailboxCredentials, query: { unreadOnly: boolean }) {
      imap.check(credentials);
      const all = [11, 10].map((uid) => ({
        uid, from: { name: 'Subbag Umum', address: 'umum@contoh.bps.go.id' }, subject: `Surel ${uid}`,
        date: '2026-12-25T01:00:00.000Z', seen: imap.seen.has(uid), hasAttachments: uid === 11, sizeBytes: 100,
      }));
      const items = query.unreadOnly ? all.filter((m) => !m.seen) : all;
      return { items, total: items.length, unreadCount: all.filter((m) => !m.seen).length };
    }
    async read(credentials: MailboxCredentials, uid: number, options: { markSeen: boolean }) {
      imap.check(credentials);
      if (uid !== 10 && uid !== 11) throw new MailboxError('NOT_FOUND', 'Surel tidak ditemukan');
      if (options.markSeen) imap.seen.add(uid);
      return { uid, from: null, to: [], cc: [], subject: `Surel ${uid}`, date: null, html: '<p>Halo</p>', text: 'Halo', attachments: [] };
    }
    async attachment(credentials: MailboxCredentials, uid: number, index: number) {
      imap.check(credentials);
      if (uid !== 11 || index !== 0) throw new MailboxError('NOT_FOUND', 'Lampiran tidak ditemukan');
      return { filename: 'Undangan "rapat".html', mimeType: 'text/html', content: new TextEncoder().encode('<script>alert(1)</script>') };
    }
  },
}));

const prisma = new PrismaClient();
let auth: ReturnType<typeof vi.fn>;
const r: Record<string, RouteHandler> = {};
let fx: OrgFixture;
let auditor: Actor;
const MAIL_ENV = {
  MAIL_IMAP_HOST: 'mail.contoh.bps.go.id',
  MAIL_CRED_ENC_KEY: Buffer.alloc(32, 6).toString('base64'),
  MAIL_ALLOWED_DOMAIN: 'contoh.bps.go.id',
  MAIL_WEBMAIL_URL: 'https://mail.contoh.bps.go.id',
};

const as = (actor: Actor | null) => auth.mockResolvedValue(actor ? sessionFor(actor) : null);
const connect = (password = 'sandi-benar', username = 'Pegawai@Contoh.BPS.go.id') =>
  invoke(r.connect, { method: 'POST', body: { username, password } });

beforeAll(async () => {
  auth = vi.mocked((await import('@/infrastructure/auth/auth')).auth);
  const root = await import('@/app/api/v1/kotak-masuk/route');
  Object.assign(r, {
    status: root.GET,
    connect: root.POST,
    disconnect: root.DELETE,
    list: (await import('@/app/api/v1/kotak-masuk/pesan/route')).GET,
    read: (await import('@/app/api/v1/kotak-masuk/pesan/[uid]/route')).GET,
    attachment: (await import('@/app/api/v1/kotak-masuk/pesan/[uid]/lampiran/[index]/route')).GET,
  });
  fx = await createOrgFixture(prisma, 'Mail');
  auditor = await createActor(prisma, fx.unitKerja, 'AUDITOR');
});

beforeEach(() => imap.reset());

afterEach(async () => {
  for (const key of Object.keys(MAIL_ENV)) delete process.env[key];
  await prisma.mailInboxConnection.deleteMany({});
});

afterAll(async () => {
  await deleteAllTestData(prisma);
  await prisma.$disconnect();
});

describe('Kotak Masuk mati (variabel belum diisi)', () => {
  it('status melaporkan nonaktif dan semua aksi ditolak', async () => {
    as(null);
    for (const handler of [r.status, r.connect, r.disconnect, r.list]) {
      expect((await invoke(handler)).status).toBe(401);
    }
    expect((await invoke(r.read, { params: { uid: '10' } })).status).toBe(401);
    expect((await invoke(r.attachment, { params: { uid: '11', index: '0' } })).status).toBe(401);
    as(fx.anggota);
    const status = await invoke(r.status);
    expect(status.json.data).toEqual({ enabled: false, allowedDomain: null, webmailUrl: null, connection: null });
    expect(status.headers.get('cache-control')).toBe('private, no-store');
    expect((await connect()).status).toBe(404);
    expect((await invoke(r.disconnect, { method: 'DELETE' })).status).toBe(404);
    expect((await invoke(r.list)).status).toBe(404);
    expect((await invoke(r.read, { params: { uid: '10' } })).status).toBe(404);
    expect((await invoke(r.attachment, { params: { uid: '11', index: '0' } })).status).toBe(404);
    expect(imap.logins).toHaveLength(0);
  });
});

describe('Kotak Masuk hidup', () => {
  beforeEach(() => {
    Object.assign(process.env, MAIL_ENV);
  });

  it('AUDITOR tidak bisa menghubungkan atau memutus', async () => {
    as(auditor);
    expect((await connect()).status).toBe(403);
    expect((await invoke(r.disconnect, { method: 'DELETE' })).status).toBe(403);
    expect((await invoke(r.status)).json.data).toMatchObject({ enabled: true, connection: { connected: false } });
  });

  it('validasi input, domain lain, login ditolak, dan server mati tidak menyimpan apa pun', async () => {
    as(fx.anggota);
    expect((await invoke(r.connect, { method: 'POST', body: { username: 'bukan surel', password: '' } })).status).toBe(400);
    expect((await connect('sandi-benar', 'orang@gmail.com')).json.error).toBe('Gunakan alamat surel kantor @contoh.bps.go.id');
    const rejected = await connect('salah');
    expect(rejected.status).toBe(400);
    expect(rejected.json.error).toBe('Login ditolak server surel. Periksa alamat dan kata sandi.');
    imap.down = true;
    expect((await connect()).status).toBe(500);
    expect(await prisma.mailInboxConnection.count()).toBe(0);
    expect((await invoke(r.list)).status).toBe(404);
  });

  it('menghubungkan, membaca, mengunduh lampiran, dan memutus; kata sandi tidak tersimpan polos', async () => {
    as(fx.anggota);
    const connected = await connect();
    expect(connected.status).toBe(200);
    expect(connected.json.data).toMatchObject({ connected: true, status: 'ACTIVE', username: 'pegawai@contoh.bps.go.id' });
    expect(JSON.stringify(connected.json)).not.toContain('sandi-benar');

    const row = await prisma.mailInboxConnection.findFirstOrThrow({ where: { pegawaiId: fx.anggota.id, deletedAt: null } });
    expect(row.passwordEncrypted).toBeTruthy();
    expect(row.passwordEncrypted).not.toContain('sandi-benar');

    const status = await invoke(r.status);
    expect(status.json.data).toMatchObject({
      enabled: true, allowedDomain: 'contoh.bps.go.id', webmailUrl: 'https://mail.contoh.bps.go.id/',
      connection: { connected: true, username: 'pegawai@contoh.bps.go.id' },
    });

    const list = await invoke(r.list, { path: '/api/v1/kotak-masuk/pesan?page=1&limit=10' });
    expect(list.status).toBe(200);
    expect(list.headers.get('cache-control')).toBe('private, no-store');
    expect(list.json.data.map((m: { uid: number }) => m.uid)).toEqual([11, 10]);
    expect(list.json).toMatchObject({ total: 2, unreadCount: 1, pagination: { page: 1, limit: 10, total: 2 } });
    expect(imap.logins.at(-1)).toEqual({ username: 'pegawai@contoh.bps.go.id', password: 'sandi-benar' });
    expect((await invoke(r.list, { path: '/api/v1/kotak-masuk/pesan?unread=ya' })).status).toBe(400);

    const read = await invoke(r.read, { params: { uid: '11' } });
    expect(read.json.data).toMatchObject({ uid: 11, subject: 'Surel 11', html: '<p>Halo</p>' });
    expect(read.headers.get('cache-control')).toBe('private, no-store');
    const unread = await invoke(r.list, { path: '/api/v1/kotak-masuk/pesan?unread=1' });
    expect(unread.json).toMatchObject({ data: [], unreadCount: 0 });
    expect((await invoke(r.read, { params: { uid: '99' } })).status).toBe(404);
    expect((await invoke(r.read, { params: { uid: 'abc' } })).status).toBe(400);

    const file = await r.attachment(new Request('http://localhost/x') as never, { params: Promise.resolve({ uid: '11', index: '0' }) }) as Response;
    expect(file.status).toBe(200);
    expect(file.headers.get('content-type')).toBe('application/octet-stream');
    expect(file.headers.get('content-disposition')).toStartWith('attachment; filename="Undangan _rapat_.html"');
    expect(file.headers.get('x-content-type-options')).toBe('nosniff');
    expect(file.headers.get('cache-control')).toBe('private, no-store');
    // Stub next/server menyimpan body mentah di `payload`.
    expect(Buffer.from((file as unknown as { payload: Uint8Array }).payload).toString()).toBe('<script>alert(1)</script>');
    expect((await invoke(r.attachment, { params: { uid: '11', index: '5' } })).status).toBe(404);
    expect((await invoke(r.attachment, { params: { uid: '11', index: '-1' } })).status).toBe(400);

    // Pegawai lain tidak melihat koneksi ini.
    as(fx.ketua);
    expect((await invoke(r.list)).status).toBe(404);
    expect((await invoke(r.status)).json.data.connection).toMatchObject({ connected: false, username: null });

    as(fx.anggota);
    expect((await invoke(r.disconnect, { method: 'DELETE' })).status).toBe(204);
    const revoked = await prisma.mailInboxConnection.findFirstOrThrow({ where: { id: row.id } });
    expect(revoked.deletedAt).not.toBeNull();
    expect(revoked.passwordEncrypted).toBeNull();
    expect((await invoke(r.disconnect, { method: 'DELETE' })).status).toBe(404);
  });

  it('kata sandi kantor berubah: koneksi ditandai galat sampai dihubungkan ulang', async () => {
    as(fx.anggota);
    await connect();
    imap.password = 'sandi-baru';
    const res = await invoke(r.list);
    expect(res.status).toBe(409);
    expect(res.json.error).toBe('Login kotak surat ditolak. Hubungkan ulang dengan kata sandi terbaru.');
    expect((await invoke(r.status)).json.data.connection).toMatchObject({ connected: false, status: 'ERROR', lastErrorCode: 'AUTH_FAILED' });

    // Bila server kembali menerima kata sandi lama, koneksi pulih sendiri.
    imap.password = 'sandi-benar';
    expect((await invoke(r.list)).status).toBe(200);
    expect((await invoke(r.status)).json.data.connection).toMatchObject({ connected: true, status: 'ACTIVE', lastErrorCode: null });

    imap.password = 'sandi-baru';
    const again = await connect('sandi-baru');
    expect(again.json.data).toMatchObject({ connected: true, status: 'ACTIVE' });
    expect(await prisma.mailInboxConnection.count({ where: { pegawaiId: fx.anggota.id, deletedAt: null } })).toBe(1);
    expect(await prisma.mailInboxConnection.count({ where: { pegawaiId: fx.anggota.id } })).toBe(2);
  });

  it('kunci enkripsi diganti: minta hubungkan ulang tanpa menghubungi server', async () => {
    as(fx.anggota);
    await connect();
    process.env.MAIL_CRED_ENC_KEY = Buffer.alloc(32, 8).toString('base64');
    const logins = imap.logins.length;
    expect((await invoke(r.read, { params: { uid: '10' } })).status).toBe(409);
    expect(imap.logins).toHaveLength(logins);
  });
});
