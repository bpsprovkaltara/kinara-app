import { afterEach, beforeEach, describe, expect, it, vi } from 'bun:test';
import { stubGlobal, unstubAllGlobals } from '../../utils/bun-compat';
import { apiDelete, ApiError, apiGet, apiPatch, apiPost } from '@/shared/lib/api-client';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8' } });

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  stubGlobal('fetch', fetchMock);
  stubGlobal('window', { location: { origin: 'https://kinara.example' } });
});

afterEach(() => {
  unstubAllGlobals();
});

describe('api-client', () => {
  it('apiGet menyusun URL /api/v1 dan melewati parameter undefined', async () => {
    fetchMock.mockResolvedValue(json({ success: true, data: [1], total: 1 }));
    const res = await apiGet<number[]>('/aktivitas', { status: 'TODO', search: undefined, page: '2' });
    expect(res).toEqual({ success: true, data: [1], total: 1 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://kinara.example/api/v1/aktivitas?status=TODO&page=2');
    expect(init).toMatchObject({ method: 'GET' });

    fetchMock.mockResolvedValue(json({ success: true }));
    await apiGet('/tim');
    expect(fetchMock.mock.calls[1][0]).toBe('https://kinara.example/api/v1/tim');
  });

  it('apiPost/apiPatch mengirim body JSON; apiDelete 204 dianggap sukses', async () => {
    fetchMock.mockResolvedValueOnce(json({ success: true, data: { id: 'a' } }, 201));
    expect((await apiPost('/tim', { name: 'X' })).data).toEqual({ id: 'a' });
    expect(fetchMock.mock.calls[0]).toEqual(['/api/v1/tim', expect.objectContaining({ method: 'POST', body: '{"name":"X"}' })]);

    fetchMock.mockResolvedValueOnce(json({ success: true, data: { id: 'a', name: 'Y' } }));
    expect((await apiPatch('/tim/a', { name: 'Y' })).data).toEqual({ id: 'a', name: 'Y' });
    expect(fetchMock.mock.calls[1][1]).toMatchObject({ method: 'PATCH', body: '{"name":"Y"}' });

    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    expect(await apiDelete('/tim/a')).toEqual({ success: true });
    expect(fetchMock.mock.calls[2][1]).toMatchObject({ method: 'DELETE' });
  });

  it('error JSON menjadi ApiError dengan status, pesan, dan details', async () => {
    fetchMock.mockResolvedValue(json({ error: 'Validation failed', code: 'VALIDATION_ERROR', details: [{ path: ['name'] }] }, 400));
    const err = await apiPost('/tim', {}).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ name: 'ApiError', message: 'Validation failed', status: 400, details: [{ path: ['name'] }] });

    fetchMock.mockResolvedValue(json({}, 500));
    await expect(apiGet('/x')).rejects.toMatchObject({ message: 'An error occurred', status: 500 });
  });

  it('respons non-JSON (mis. halaman error proxy) menjadi ApiError berisi cuplikan teks', async () => {
    fetchMock.mockResolvedValue(new Response('<html>' + 'x'.repeat(500), { status: 502, statusText: 'Bad Gateway', headers: { 'content-type': 'text/html' } }));
    const err = await apiDelete('/tim/a').catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.message).toBe('Server returned 502: Bad Gateway');
    expect((err.details as { responseText: string }).responseText).toHaveLength(200);
  });
});
