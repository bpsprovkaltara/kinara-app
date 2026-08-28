/**
 * Unit tests: POST /api/v1/bahan/fetch-metadata — anti-SSRF boundary
 * Fokus: tolak IP literal, redirect ke IP privat/skema non-HTTP, limit hop,
 * dan bentuk respons sukses/gagal jaringan tetap stabil untuk UI
 * (useFetchBahanMetadata). auth + dns.lookup di-mock, fetch di-stub.
 *
 * Catatan rebinding: validasi per-hop di sini menutup vektor redirect;
 * pin IP hasil resolusi ke koneksi (anti-rebinding penuh) ditunda — lihat
 * maintenance notes plan 004.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/v1/bahan/fetch-metadata/route';
import { auth } from '@/infrastructure/auth/auth';
import { NextRequest } from 'next/server';

vi.mock('@/infrastructure/auth/auth', () => ({ auth: vi.fn() }));
vi.mock('node:dns/promises', () => ({
  default: { lookup: vi.fn() },
}));

import dns from 'node:dns/promises';

const lookup = vi.mocked(dns.lookup);
const fetchMock = vi.fn();

function makeRequest(url: string) {
  return new NextRequest('http://localhost:3000/api/v1/bahan/fetch-metadata', {
    method: 'POST',
    body: JSON.stringify({ url }),
    headers: { 'content-type': 'application/json' },
  });
}

function htmlResponse(html: string) {
  return new Response(html, {
    status: 200,
    headers: { 'content-type': 'text/html' },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', fetchMock);
  vi.mocked(auth).mockResolvedValue({ user: { id: 'user-1' } } as never);
  lookup.mockResolvedValue([{ address: '93.184.216.34', family: 4 }]);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('POST /api/v1/bahan/fetch-metadata — SSRF boundary', () => {
  it('403 untuk URL dengan IP literal private — fetch tidak pernah dipanggil', async () => {
    const res = await POST(makeRequest('http://127.0.0.1:8080/admin'));
    const body = await res.json();

    expect(res.status).toBe(403);
    expect(body).toEqual({
      error: 'Akses ke alamat jaringan internal tidak diizinkan',
      code: 'AUTHORIZATION_ERROR',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('403 untuk URL dengan hostname yang resolve ke private (mis. localhost nama)', async () => {
    lookup.mockResolvedValue([{ address: '10.0.0.5', family: 4 }]);

    const res = await POST(makeRequest('http://intranet.example.test/'));

    expect(res.status).toBe(403);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('403 saat redirect membawa ke IP literal private — hop tidak pernah di-fetch', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { location: 'http://127.0.0.1/metadata' },
      }),
    );

    const res = await POST(makeRequest('https://attacker.test/redir'));
    const body = await res.json();

    expect(res.status).toBe(403);
    expect(body.code).toBe('AUTHORIZATION_ERROR');
    // Hanya hop pertama (publik) yang boleh di-fetch
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://attacker.test/redir',
      expect.objectContaining({ redirect: 'manual' }),
    );
  });

  it('403 saat redirect membawa ke hostname yang resolve ke private', async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(null, {
          status: 301,
          headers: { location: 'http://internal.example.test/secret' },
        }),
      )
      .mockResolvedValue(htmlResponse('<title>ok</title>'));

    lookup
      .mockResolvedValueOnce([{ address: '93.184.216.34', family: 4 }]) // hop awal
      .mockResolvedValueOnce([{ address: '192.168.1.5', family: 4 }]); // hop redirect

    const res = await POST(makeRequest('https://attacker.test/redir'));

    expect(res.status).toBe(403);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('403 saat redirect membawa ke skema non-HTTP', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, {
        status: 302,
        headers: { location: 'file:///etc/passwd' },
      }),
    );

    const res = await POST(makeRequest('https://attacker.test/redir'));

    expect(res.status).toBe(403);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('mengikuti redirect valid lintas host publik lalu mengekstrak metadata', async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { location: 'https://cdn.example.test/article' },
        }),
      )
      .mockResolvedValueOnce(
        htmlResponse(
          '<html><head><title>Kinara</title>' +
            '<meta property="og:description" content="Deskripsi"></head></html>',
        ),
      );

    const res = await POST(makeRequest('https://example.test/post'));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({
      success: true,
      data: {
        judul: 'Kinara',
        deskripsi: 'Deskripsi',
        // favicon tetap dari origin URL awal — kontrak lama dipertahankan
        faviconUrl: 'https://example.test/favicon.ico',
      },
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('relative Location di-resolve terhadap URL hop saat ini', async () => {
    fetchMock
      .mockResolvedValueOnce(
        new Response(null, { status: 302, headers: { location: '/final' } }),
      )
      .mockResolvedValueOnce(htmlResponse('<title>Final</title>'));

    const res = await POST(makeRequest('https://example.test/a/b'));

    expect(res.status).toBe(200);
    expect((await res.json()).data.judul).toBe('Final');
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      'https://example.test/final',
      expect.anything(),
    );
  });

  it('maksimal 3 redirect — lebih dari itu mengembalikan hasil kosong (ok)', async () => {
    for (let i = 0; i < 5; i++) {
      fetchMock.mockResolvedValueOnce(
        new Response(null, {
          status: 302,
          headers: { location: `https://example.test/loop-${i + 1}` },
        }),
      );
    }

    const res = await POST(makeRequest('https://example.test/start'));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({ success: true, data: {} });
    // 1 panggilan awal + 3 hop diikuti
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('kegagalan jaringan mengembalikan hasil kosong — kontrak UI dipertahankan', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));

    const res = await POST(makeRequest('https://example.test/down'));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body).toEqual({ success: true, data: {} });
  });

  it('401 saat tidak ada session', async () => {
    vi.mocked(auth).mockResolvedValue(null);

    const res = await POST(makeRequest('https://example.test/x'));

    expect(res.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('400 untuk skema non-HTTP pada URL awal', async () => {
    const res = await POST(makeRequest('ftp://example.test/file'));

    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
