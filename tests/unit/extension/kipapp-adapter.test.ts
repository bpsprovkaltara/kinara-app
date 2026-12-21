import { describe, expect, it, mock } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createKipappAdapter } from '../../../extension/src/kipapp-adapter';

const activeProfileFixture = JSON.parse(
  readFileSync(join(process.cwd(), 'tests/fixtures/kipapp/active-profile.json'), 'utf-8'),
) as Record<string, unknown>;

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json; charset=utf-8', ...(init.headers ?? {}) },
    ...init,
  });
}

describe('extension KIPAPP HTTP adapter — GET_ACTIVE_PROFILE contract', () => {
  it('membaca profil aktif KIPAPP memakai credentials include dan memetakan field fixture nyata', async () => {
    const fetchStub = mock(async () => jsonResponse(activeProfileFixture));

    const adapter = createKipappAdapter({
      baseUrl: 'https://kipapp.bps.go.id',
      fetchFn: fetchStub as unknown as typeof fetch,
    });

    const result = await adapter.getActiveProfile();

    expect(fetchStub).toHaveBeenCalledTimes(1);
    const [url, init] = fetchStub.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/^https:\/\/kipapp\.bps\.go\.id\//);
    expect(init.credentials).toBe('include');

    expect(result).toEqual({
      ok: true,
      data: {
        kipappPegawaiId: '119403',
        nip: '197712082000121002',
        nipBps: '340016185',
        nama: 'Dr. Mustaqim SST., SE., M.Si.',
        jabatan: 'Kepala BPS Provinsi',
        unitKerja: 'BPS Provinsi Kalimantan Utara',
      },
    });
  });

  it('mendukung payload profil langsung tanpa pembungkus data', async () => {
    const fetchStub = mock(async () =>
      jsonResponse({
        pegawaiid: '200145',
        nipbaru: '199205102015031001',
        niplama: '340058123',
        nama: 'Andi Pratama',
        jabatan: 'Statistisi Ahli Pertama',
      }),
    );

    const adapter = createKipappAdapter({
      fetchFn: fetchStub as unknown as typeof fetch,
    });

    const result = await adapter.getActiveProfile();

    expect(result).toEqual({
      ok: true,
      data: {
        kipappPegawaiId: '200145',
        nip: '199205102015031001',
        nipBps: '340058123',
        nama: 'Andi Pratama',
        jabatan: 'Statistisi Ahli Pertama',
        unitKerja: null,
      },
    });
  });

  it.each([401, 403])(
    'mengembalikan UNAUTHENTICATED_KIPAPP ketika KIPAPP merespons HTTP %d',
    async (status) => {
      const fetchStub = mock(async () =>
        jsonResponse({ message: 'Unauthenticated' }, { status }),
      );

      const adapter = createKipappAdapter({
        fetchFn: fetchStub as unknown as typeof fetch,
      });

      const result = await adapter.getActiveProfile();

      expect(result).toEqual({
        ok: false,
        error: expect.objectContaining({ code: 'UNAUTHENTICATED_KIPAPP' }),
      });
    },
  );

  it('mengembalikan UNAUTHENTICATED_KIPAPP ketika KIPAPP mengarahkan ke halaman login SSO', async () => {
    const htmlLogin = new Response('<html><body><form action="/sso/login"></form></body></html>', {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    });
    Object.defineProperty(htmlLogin, 'redirected', { value: true });
    Object.defineProperty(htmlLogin, 'url', {
      value: 'https://sso.bps.go.id/auth/realms/pegawai-bps/protocol/openid-connect/auth',
    });

    const fetchStub = mock(async () => htmlLogin);
    const adapter = createKipappAdapter({
      fetchFn: fetchStub as unknown as typeof fetch,
    });

    const result = await adapter.getActiveProfile();

    expect(result).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'UNAUTHENTICATED_KIPAPP' }),
    });
  });

  it('mengembalikan UNAUTHENTICATED_KIPAPP ketika sesi kosong tanpa identitas pegawai', async () => {
    const fetchStub = mock(async () =>
      jsonResponse({ status: true, data: null }),
    );

    const adapter = createKipappAdapter({
      fetchFn: fetchStub as unknown as typeof fetch,
    });

    const result = await adapter.getActiveProfile();

    expect(result).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'UNAUTHENTICATED_KIPAPP' }),
    });
  });

  it('membedakan galat jaringan (fetch throw) sebagai NETWORK_ERROR, bukan UNAUTHENTICATED_KIPAPP', async () => {
    const fetchStub = mock(async () => {
      throw new TypeError('Failed to fetch');
    });

    const adapter = createKipappAdapter({
      fetchFn: fetchStub as unknown as typeof fetch,
    });

    const result = await adapter.getActiveProfile();

    expect(result).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'NETWORK_ERROR' }),
    });
  });

  it('membedakan galat server 5xx sebagai NETWORK_ERROR, bukan UNAUTHENTICATED_KIPAPP', async () => {
    const fetchStub = mock(async () =>
      jsonResponse({ message: 'Internal Server Error' }, { status: 503 }),
    );

    const adapter = createKipappAdapter({
      fetchFn: fetchStub as unknown as typeof fetch,
    });

    const result = await adapter.getActiveProfile();

    expect(result).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'NETWORK_ERROR' }),
    });
  });
});
