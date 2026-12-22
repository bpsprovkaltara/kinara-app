import { describe, expect, it, mock } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createKipappAdapter } from '../../../extension/src/kipapp-adapter';
import { createExtensionMessageHandler } from '../../../extension/src/message-handler';

const pelaksanaanListFixture = JSON.parse(
  readFileSync(join(process.cwd(), 'tests/fixtures/kipapp/pelaksanaan-list.json'), 'utf-8'),
) as Record<string, unknown>;

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json; charset=utf-8', ...(init.headers ?? {}) },
    ...init,
  });
}

const baseSegment = {
  kipappRkId: 'rk-kipapp-55',
  segmentStart: '2026-03-25',
  segmentEnd: '2026-03-31',
  title: 'Pengolahan Susenas',
  description: 'Validasi kuesioner',
  buktiDukungUrl: 'https://drive.google.com/file/d/bukti-1',
  externalId: null,
};

describe('extension KIPAPP HTTP adapter — PUSH_PELAKSANAAN_SEGMENT contract', () => {
  it('saat externalId kosong: melakukan POST lalu re-GET untuk menangkap kegiatanperhariid', async () => {
    const fetchStub = mock(async (url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        return jsonResponse({ status: true, message: 'Berhasil disimpan' }, { status: 201 });
      }
      if (init?.method === 'GET') {
        return jsonResponse(pelaksanaanListFixture);
      }
      throw new Error(`Unexpected call: ${init?.method} ${url}`);
    });

    const adapter = createKipappAdapter({
      baseUrl: 'https://kipapp.bps.go.id',
      fetchFn: fetchStub as unknown as typeof fetch,
    });

    const result = await adapter.pushPelaksanaanSegment(baseSegment);

    expect(result).toEqual({
      ok: true,
      data: {
        externalId: '880101',
        operation: 'create',
      },
    });
    expect(fetchStub).toHaveBeenCalledTimes(2);
    const [postUrl, postInit] = fetchStub.mock.calls[0] as [string, RequestInit];
    expect(postUrl).toMatch(/^https:\/\/kipapp\.bps\.go\.id\//);
    expect(postInit.method).toBe('POST');
    expect(postInit.credentials).toBe('include');
    const postBody = JSON.parse(String(postInit.body));
    expect(postBody).toMatchObject({
      rkproyekid: 'rk-kipapp-55',
      uraian: 'Pengolahan Susenas',
      tanggalmulai: '2026-03-25',
      tanggalselesai: '2026-03-31',
      buktidukung: 'https://drive.google.com/file/d/bukti-1',
    });

    const [getUrl, getInit] = fetchStub.mock.calls[1] as [string, RequestInit];
    expect(getInit.method).toBe('GET');
    expect(getUrl).toContain('rkproyekid=rk-kipapp-55');
    expect(getUrl).toContain('tanggalmulai=2026-03-25');
  });

  it('saat re-GET tidak memuat baris yang cocok (RK, tanggal, judul): mengembalikan INTERNAL_ERROR bukan ID baris terakhir', async () => {
    const fetchStub = mock(async (url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        return jsonResponse({ status: true, message: 'Berhasil disimpan' }, { status: 201 });
      }
      if (init?.method === 'GET') {
        return jsonResponse({
          data: [
            {
              kegiatanperhariid: '999999',
              rkproyekid: 'rk-kipapp-55',
              tanggalmulai: '2026-03-25',
              tanggalselesai: '2026-03-31',
              uraian: 'Kegiatan Lain Yang Tidak Cocok',
            },
          ],
        });
      }
      throw new Error(`Unexpected call: ${init?.method} ${url}`);
    });

    const adapter = createKipappAdapter({
      baseUrl: 'https://kipapp.bps.go.id',
      fetchFn: fetchStub as unknown as typeof fetch,
    });

    const result = await adapter.pushPelaksanaanSegment(baseSegment);

    expect(result).toEqual({
      ok: false,
      error: expect.objectContaining({
        code: 'INTERNAL_ERROR',
      }),
    });
  });

  it('saat externalId tersedia: melakukan PUT ke entri eksisting tanpa re-GET', async () => {
    const fetchStub = mock(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') {
        return jsonResponse({ status: true, message: 'Berhasil diperbarui' });
      }
      throw new Error(`Unexpected method ${init?.method}`);
    });

    const adapter = createKipappAdapter({
      baseUrl: 'https://kipapp.bps.go.id',
      fetchFn: fetchStub as unknown as typeof fetch,
    });

    const result = await adapter.pushPelaksanaanSegment({
      ...baseSegment,
      externalId: '880101',
      title: 'Pengolahan Susenas Final',
    });

    expect(result).toEqual({
      ok: true,
      data: {
        externalId: '880101',
        operation: 'update',
      },
    });
    expect(fetchStub).toHaveBeenCalledTimes(1);
    const [putUrl, putInit] = fetchStub.mock.calls[0] as [string, RequestInit];
    expect(putUrl).toContain('/880101');
    expect(putInit.method).toBe('PUT');
    expect(putInit.credentials).toBe('include');
  });

  it('mengembalikan UNAUTHENTICATED_KIPAPP pada 401 dan NETWORK_ERROR pada 5xx', async () => {
    const fetch401 = mock(async () => jsonResponse({ message: 'Unauthorized' }, { status: 401 }));
    const adapter401 = createKipappAdapter({ fetchFn: fetch401 as unknown as typeof fetch });
    expect(await adapter401.pushPelaksanaanSegment(baseSegment)).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'UNAUTHENTICATED_KIPAPP' }),
    });

    const fetch500 = mock(async () => jsonResponse({ message: 'Server Error' }, { status: 502 }));
    const adapter500 = createKipappAdapter({ fetchFn: fetch500 as unknown as typeof fetch });
    expect(await adapter500.pushPelaksanaanSegment(baseSegment)).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'NETWORK_ERROR' }),
    });
  });

  it('message-handler meneruskan PUSH_PELAKSANAAN_SEGMENT valid ke adapter dan menolak payload invalid', async () => {
    const pushMock = mock(async () => ({
      ok: true as const,
      data: { externalId: '880101', operation: 'create' as const },
    }));
    const handler = createExtensionMessageHandler({
      version: '0.1.0',
      protocolVersion: 1,
      capabilities: ['PING', 'GET_ACTIVE_PROFILE', 'PUSH_PELAKSANAAN_SEGMENT'],
      allowedOrigins: ['http://localhost:3000'],
      kipappAdapter: {
        getActiveProfile: mock(async () => ({ ok: false as const, error: { code: 'UNAUTHENTICATED_KIPAPP' as const, message: '' } })),
        pushPelaksanaanSegment: pushMock,
      },
    });

    const bad = await handler(
      { type: 'PUSH_PELAKSANAAN_SEGMENT', payload: { kipappRkId: '' } },
      { origin: 'http://localhost:3000' },
    );
    expect(bad).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'INVALID_REQUEST' }),
    });
    expect(pushMock).not.toHaveBeenCalled();

    const good = await handler(
      { type: 'PUSH_PELAKSANAAN_SEGMENT', payload: baseSegment },
      { origin: 'http://localhost:3000' },
    );
    expect(good).toEqual({
      ok: true,
      data: { externalId: '880101', operation: 'create' },
    });
    expect(pushMock).toHaveBeenCalledTimes(1);
  });
});
