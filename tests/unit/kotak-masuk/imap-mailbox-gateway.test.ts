import { describe, expect, it, vi } from 'bun:test';
import { ImapMailboxGateway, MAX_MESSAGE_BYTES, structureHasAttachment, type ImapClient } from '@/infrastructure/mail/imap-mailbox-gateway';
import { MailboxError } from '@/core/ports/MailboxGateway';

const creds = { username: 'pegawai@contoh.bps.go.id', password: 'rahasia' };
const RAW = 'From: "Subbag" <umum@contoh.bps.go.id>\r\nSubject: Rapat\r\nContent-Type: text/plain\r\n\r\nIsi';

type Message = { uid: number; envelope?: unknown; flags?: Set<string>; size?: number; bodyStructure?: unknown; internalDate?: Date };

function fakeClient(overrides: Partial<Record<keyof ImapClient, unknown>> = {}) {
  const release = vi.fn();
  const messages: Message[] = [
    { uid: 10, envelope: { subject: 'Lama', from: [{ name: 'A', address: 'a@x.id' }], date: new Date('2026-12-20T00:00:00Z') }, flags: new Set(['\\Seen']), size: 100, bodyStructure: { type: 'text/plain' } },
    { uid: 12, envelope: { subject: '', from: [] }, flags: new Set(), size: 300, internalDate: new Date('2026-12-24T00:00:00Z'), bodyStructure: { type: 'multipart/mixed', childNodes: [{ type: 'text/plain' }, { type: 'application/pdf', disposition: 'attachment' }] } },
    { uid: 11, envelope: { subject: ' Baru ', from: [{ address: 'b@x.id' }], date: 'bukan tanggal' }, flags: new Set(), size: 200 },
  ];
  const client = {
    connect: vi.fn().mockResolvedValue(undefined),
    logout: vi.fn().mockResolvedValue(undefined),
    close: vi.fn(),
    getMailboxLock: vi.fn().mockResolvedValue({ release }),
    search: vi.fn().mockResolvedValue([10, 11, 12]),
    status: vi.fn().mockResolvedValue({ unseen: 2 }),
    fetch: vi.fn((range: string) => (async function* () {
      const wanted = range.split(',').map(Number);
      for (const m of messages) if (wanted.includes(m.uid)) yield m;
    })()),
    fetchOne: vi.fn(async (_uid: string, query: { source?: boolean }) => (query.source ? { uid: 11, source: Buffer.from(RAW) } : { uid: 11, size: 100 })),
    messageFlagsAdd: vi.fn().mockResolvedValue(true),
    ...overrides,
  };
  return { client, release };
}

function gatewayWith(client: unknown) {
  const createClient = vi.fn().mockReturnValue(client);
  return { gateway: new ImapMailboxGateway({ host: 'mail.contoh.bps.go.id', port: 993, createClient }), createClient };
}

describe('ImapMailboxGateway', () => {
  it('selalu TLS ke host dari konfigurasi dan menutup koneksi setelah selesai', async () => {
    const { client, release } = fakeClient();
    const { gateway, createClient } = gatewayWith(client);
    await gateway.verify(creds);
    expect(createClient.mock.calls[0][0]).toMatchObject({
      host: 'mail.contoh.bps.go.id', port: 993, secure: true, logger: false, disableAutoIdle: true,
      auth: { user: creds.username, pass: creds.password },
    });
    expect(client.getMailboxLock).toHaveBeenCalledWith('INBOX');
    expect(release).toHaveBeenCalled();
    expect(client.logout).toHaveBeenCalled();
  });

  it('membedakan login ditolak dari server tidak terjangkau', async () => {
    const auth = fakeClient({ connect: vi.fn().mockRejectedValue(Object.assign(new Error('x'), { authenticationFailed: true })) });
    await expect(gatewayWith(auth.client).gateway.verify(creds)).rejects.toMatchObject({ code: 'AUTH_FAILED' });
    expect(auth.client.close).toHaveBeenCalled();
    const down = fakeClient({ connect: vi.fn().mockRejectedValue(new Error('ECONNREFUSED')) });
    await expect(gatewayWith(down.client).gateway.verify(creds)).rejects.toMatchObject({ code: 'UNAVAILABLE' });
    const broken = fakeClient({ search: vi.fn().mockRejectedValue(new Error('BAD')), logout: vi.fn().mockRejectedValue(new Error('x')) });
    await expect(gatewayWith(broken.client).gateway.list(creds, { page: 1, limit: 25, unreadOnly: false })).rejects.toMatchObject({ code: 'UNAVAILABLE' });
    expect(broken.client.close).toHaveBeenCalled();
  });

  it('daftar terbaru dulu, berhalaman, dengan tanda baca dan lampiran', async () => {
    const { client } = fakeClient();
    const { gateway } = gatewayWith(client);
    const result = await gateway.list(creds, { page: 1, limit: 2, unreadOnly: false });
    expect(client.search).toHaveBeenCalledWith({ all: true }, { uid: true });
    expect(client.fetch.mock.calls[0][0]).toBe('12,11');
    expect(result.total).toBe(3);
    expect(result.unreadCount).toBe(2);
    expect(result.items.map((m) => m.uid)).toEqual([12, 11]);
    expect(result.items[0]).toEqual({ uid: 12, from: null, subject: '(tanpa perihal)', date: '2026-12-24T00:00:00.000Z', seen: false, hasAttachments: true, sizeBytes: 300 });
    expect(result.items[1]).toMatchObject({ from: { name: null, address: 'b@x.id' }, subject: 'Baru', date: null });

    const page2 = await gateway.list(creds, { page: 2, limit: 2, unreadOnly: false });
    expect(page2.items.map((m) => m.uid)).toEqual([10]);
    expect(page2.items[0]).toMatchObject({ seen: true, hasAttachments: false, from: { name: 'A' } });
  });

  it('meneruskan filter belum dibaca dan pencarian ke SEARCH IMAP; hasil kosong tidak mengambil surel', async () => {
    const { client } = fakeClient({ search: vi.fn().mockResolvedValue(false), status: vi.fn().mockResolvedValue(false) });
    const result = await gatewayWith(client).gateway.list(creds, { page: 1, limit: 25, unreadOnly: true, search: ' rapat ' });
    expect(client.search).toHaveBeenCalledWith({ seen: false, or: [{ subject: 'rapat' }, { from: 'rapat' }] }, { uid: true });
    expect(client.fetch).not.toHaveBeenCalled();
    expect(result).toEqual({ items: [], total: 0, unreadCount: 0 });
  });

  it('membaca surel dan menandainya terbaca hanya bila diminta', async () => {
    const { client } = fakeClient();
    const { gateway } = gatewayWith(client);
    const detail = await gateway.read(creds, 11, { markSeen: true });
    expect(detail).toMatchObject({ uid: 11, subject: 'Rapat' });
    expect(client.messageFlagsAdd).toHaveBeenCalledWith('11', ['\\Seen'], { uid: true });
    client.messageFlagsAdd.mockClear();
    await gateway.read(creds, 11, { markSeen: false });
    expect(client.messageFlagsAdd).not.toHaveBeenCalled();
  });

  it('menolak surel yang tidak ada atau terlalu besar, dan lampiran yang tidak ada', async () => {
    const missing = fakeClient({ fetchOne: vi.fn().mockResolvedValue(false) });
    await expect(gatewayWith(missing.client).gateway.read(creds, 99, { markSeen: true })).rejects.toBeInstanceOf(MailboxError);
    await expect(gatewayWith(missing.client).gateway.read(creds, 99, { markSeen: true })).rejects.toMatchObject({ code: 'NOT_FOUND' });
    const noSource = fakeClient({ fetchOne: vi.fn(async (_u: string, q: { source?: boolean }) => (q.source ? { uid: 1 } : { uid: 1, size: 1 })) });
    await expect(gatewayWith(noSource.client).gateway.read(creds, 1, { markSeen: false })).rejects.toMatchObject({ code: 'NOT_FOUND' });
    const huge = fakeClient({ fetchOne: vi.fn().mockResolvedValue({ uid: 1, size: MAX_MESSAGE_BYTES + 1 }) });
    await expect(gatewayWith(huge.client).gateway.read(creds, 1, { markSeen: true })).rejects.toMatchObject({ code: 'TOO_LARGE' });
    const { client } = fakeClient();
    await expect(gatewayWith(client).gateway.attachment(creds, 11, 0)).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('mengunduh lampiran berdasarkan indeks', async () => {
    const raw = 'From: a@x.id\r\nContent-Type: multipart/mixed; boundary="b"\r\n\r\n--b\r\nContent-Type: text/plain\r\n\r\nhai\r\n--b\r\nContent-Type: text/csv\r\nContent-Disposition: attachment; filename="data.csv"\r\n\r\na,b\r\n--b--\r\n';
    const { client } = fakeClient({ fetchOne: vi.fn(async (_u: string, q: { source?: boolean }) => (q.source ? { uid: 5, source: Buffer.from(raw) } : { uid: 5, size: 10 })) });
    const file = await gatewayWith(client).gateway.attachment(creds, 5, 0);
    expect(file.filename).toBe('data.csv');
    expect(new TextDecoder().decode(file.content)).toContain('a,b');
  });
});

describe('structureHasAttachment', () => {
  it('mengenali lampiran bersarang dan mengabaikan gambar inline', () => {
    expect(structureHasAttachment(undefined)).toBe(false);
    expect(structureHasAttachment({ type: 'image/png', disposition: 'inline' } as never)).toBe(false);
    expect(structureHasAttachment({ type: 'multipart/mixed', childNodes: [{ type: 'multipart/related', childNodes: [{ type: 'application/pdf', disposition: 'ATTACHMENT' }] }] } as never)).toBe(true);
  });
});
