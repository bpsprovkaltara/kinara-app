import { afterEach, describe, expect, it, vi } from 'bun:test';

import { MenaraClient, MenaraClientError } from '@/infrastructure/menara/menara-client';

const payload = {
  id: 'menara-1', nip: '199001012020011001', nipBps: null, namaLengkap: 'Ayu',
  email: 'ayu@example.test', unitKerjaId: 'unit-1', unitKerja: { id: 'unit-1', code: '1', kodeBps: '6500', name: 'Provinsi' },
  jabatan: 'Statistisi', jenisJabatan: 'FUNGSIONAL', golongan: 'III/a', eselon: null,
  status: 'AKTIF', tanggalMasuk: '2020-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', deleted: false,
};

describe('MenaraClient', () => {
  afterEach(() => vi.restoreAllMocks());

  it('mengirim bearer key dan mempertahankan cursor besar sebagai string', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      success: true, data: [{ cursor: '9007199254740993', action: 'UPSERT', source: 'crud-api', occurredAt: '2026-01-01T00:00:00.000Z', pegawai: payload }],
      nextCursor: '9007199254740993', hasMore: false,
    }), { status: 200, headers: { 'content-type': 'application/json' } }));
    const client = new MenaraClient({ baseUrl: 'https://menara.test', apiKey: 'secret', fetcher });

    const result = await client.getChanges('9007199254740992');

    expect(fetcher).toHaveBeenCalledWith('https://menara.test/api/sync/v1/pegawai/changes?since=9007199254740992&limit=500', expect.objectContaining({ headers: { Authorization: 'Bearer secret' } }));
    expect(result.nextCursor).toBe('9007199254740993');
  });

  it('mengabaikan field baru dari Menara tanpa gagal', async () => {
    const pegawai = { ...payload, fieldBaru: 'x', unitKerja: { ...payload.unitKerja, fieldBaru: 'x' } };
    const fetcher = vi.fn().mockImplementation(async () => new Response(JSON.stringify({
      success: true, data: [{ cursor: '8', action: 'UPSERT', source: 'crud-api', occurredAt: '2026-01-01T00:00:00.000Z', fieldBaru: 'x', pegawai }],
      nextCursor: '8', hasMore: false,
    }), { status: 200 }));
    const { changes } = await new MenaraClient({ baseUrl: 'https://menara.test', apiKey: 'k', fetcher }).getChanges('7');
    expect(changes[0].pegawai.nip).toBe(payload.nip);
  });

  it('menolak pagination yang tidak membuat progres', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true, data: [], nextCursor: '7', hasMore: true }), { status: 200 }));
    const client = new MenaraClient({ baseUrl: 'https://menara.test', apiKey: 'top-secret', fetcher });
    await expect(client.getChanges('7')).rejects.toMatchObject({ code: 'NO_PAGINATION_PROGRESS' });
  });

  it('tidak membocorkan API key saat respons gagal', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response('top-secret internal failure', { status: 401 }));
    const client = new MenaraClient({ baseUrl: 'https://menara.test', apiKey: 'top-secret', fetcher });
    const error = (await client.getChanges('0').catch((caught: unknown) => caught)) as MenaraClientError;
    expect(error).toBeInstanceOf(Error);
    expect(error.message).not.toContain('top-secret');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('retry 5xx maksimal dua kali tetapi tidak retry contract error', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response('down', { status: 503 }))
      .mockResolvedValueOnce(new Response('down', { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ success: true, data: [], nextCursor: '0', hasMore: false }), { status: 200 }));
    const client = new MenaraClient({ baseUrl: 'https://menara.test', apiKey: 'key', fetcher, retryDelayMs: 0 });
    await client.getChanges('0');
    expect(fetcher).toHaveBeenCalledTimes(3);

    fetcher.mockReset().mockResolvedValue(new Response(JSON.stringify({ success: true, data: [{ invalid: true }], nextCursor: '1', hasMore: false }), { status: 200 }));
    await expect(client.getChanges('0')).rejects.toMatchObject({ code: 'CONTRACT_ERROR' });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('mewajibkan HTTPS pada production', () => {
    expect(() => new MenaraClient({ baseUrl: 'http://menara.test', apiKey: 'key', environment: 'production' })).toThrow(/HTTPS/);
  });

  it('memulai snapshot dalam mode keyset dan menjaga anchor', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true, data: [payload], snapshotCursor: '12', nextAfterId: null, hasMore: false }), { status: 200 }));
    const client = new MenaraClient({ baseUrl: 'https://menara.test', apiKey: 'key', fetcher });
    await client.getSnapshotPage();
    expect(fetcher.mock.calls[0][0]).toContain('afterId=&limit=500');

    fetcher.mockResolvedValue(new Response(JSON.stringify({ success: true, data: [], snapshotCursor: '13', nextAfterId: null, hasMore: false }), { status: 200 }));
    await expect(client.getSnapshotPage({ afterId: 'a', snapshotCursor: '12' })).rejects.toMatchObject({ code: 'CURSOR_INTEGRITY_ERROR' });
  });

  it('menolak event cursor tidak terurut dan DELETE tanpa tombstone', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true, data: [
      { cursor: '2', action: 'UPSERT', source: 'x', occurredAt: '2026-01-01T00:00:00.000Z', pegawai: payload },
      { cursor: '1', action: 'UPSERT', source: 'x', occurredAt: '2026-01-01T00:00:00.000Z', pegawai: payload },
    ], nextCursor: '1', hasMore: false }), { status: 200 }));
    const client = new MenaraClient({ baseUrl: 'https://menara.test', apiKey: 'key', fetcher });
    await expect(client.getChanges('0')).rejects.toMatchObject({ code: 'CURSOR_INTEGRITY_ERROR' });

    fetcher.mockResolvedValue(new Response(JSON.stringify({ success: true, data: [{ cursor: '1', action: 'DELETE', source: 'x', occurredAt: '2026-01-01T00:00:00.000Z', pegawai: payload }], nextCursor: '1', hasMore: false }), { status: 200 }));
    await expect(client.getChanges('0')).rejects.toMatchObject({ code: 'CONTRACT_ERROR' });
  });
});
