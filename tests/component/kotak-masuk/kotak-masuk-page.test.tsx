import { afterEach, describe, expect, it, mock, vi } from 'bun:test';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import KotakMasukPage from '@/app/(dashboard)/kotak-masuk/page';
import type { KotakMasukStatusResponse } from '@/presentation/hooks/use-kotak-masuk';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

const connected: KotakMasukStatusResponse = {
  enabled: true,
  allowedDomain: 'contoh.bps.go.id',
  webmailUrl: 'https://mail.contoh.bps.go.id/',
  connection: { connected: true, status: 'ACTIVE', username: 'pegawai@contoh.bps.go.id', connectedAt: '2026-12-25T00:00:00Z', lastErrorCode: null },
};

const summaries = [
  { uid: 12, from: { name: 'Subbag Umum (demo)', address: 'umum@contoh.bps.go.id' }, subject: 'Undangan Rapat', date: '2026-12-25T01:14:00Z', seen: false, hasAttachments: false, sizeBytes: 100 },
];

type Handler = (url: URL, init: RequestInit) => Response | Promise<Response>;

function stubFetch(handler: Handler) {
  const calls: Array<{ method: string; url: URL; body?: unknown }> = [];
  const fetchMock = mock(async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = new URL(String(input instanceof Request ? input.url : input), 'http://localhost');
    calls.push({ method: init.method ?? 'GET', url, body: init.body ? JSON.parse(String(init.body)) : undefined });
    return handler(url, init);
  });
  vi.stubGlobal('fetch', fetchMock);
  return calls;
}

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}><KotakMasukPage /></QueryClientProvider>);
}

afterEach(() => vi.unstubAllGlobals());

describe('Halaman Kotak Masuk', () => {
  it('memberi tahu bila fitur belum diaktifkan', async () => {
    stubFetch(() => json({ success: true, data: { enabled: false, allowedDomain: null, webmailUrl: null, connection: null } }));
    renderPage();
    expect(await screen.findByText('Kotak Masuk belum diaktifkan')).toBeTruthy();
  });

  it('galat status ditampilkan', async () => {
    stubFetch(() => json({ error: 'x' }, 500));
    renderPage();
    expect(await screen.findByText('Kotak Masuk gagal dimuat')).toBeTruthy();
  });

  it('menghubungkan kotak surat: validasi, kirim, dan pesan galat server', async () => {
    let status: KotakMasukStatusResponse = { ...connected, connection: null };
    const calls = stubFetch((url, init) => {
      if (url.pathname === '/api/v1/kotak-masuk' && init.method === 'POST') {
        const body = JSON.parse(String(init.body));
        if (body.password === 'salah') return json({ error: 'Login ditolak server surel. Periksa alamat dan kata sandi.' }, 400);
        status = connected;
        return json({ success: true, data: connected.connection });
      }
      if (url.pathname === '/api/v1/kotak-masuk') return json({ success: true, data: status });
      return json({ success: true, data: [], total: 0, unreadCount: 0, pagination: { totalPages: 1 } });
    });
    renderPage();
    expect(await screen.findByText('Hubungkan kotak surat kantor')).toBeTruthy();
    expect(screen.getByLabelText('Alamat surel').getAttribute('placeholder')).toBe('nama@contoh.bps.go.id');

    fireEvent.click(screen.getByRole('button', { name: 'Hubungkan' }));
    expect(await screen.findByText('Alamat surel tidak valid')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Alamat surel'), { target: { value: 'pegawai@contoh.bps.go.id' } });
    fireEvent.change(screen.getByLabelText('Kata sandi surel'), { target: { value: 'salah' } });
    fireEvent.click(screen.getByRole('button', { name: 'Hubungkan' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toBe('Login ditolak server surel. Periksa alamat dan kata sandi.');
    expect((screen.getByLabelText('Kata sandi surel') as HTMLInputElement).value).toBe('');

    fireEvent.change(screen.getByLabelText('Kata sandi surel'), { target: { value: 'benar' } });
    fireEvent.click(screen.getByRole('button', { name: 'Hubungkan' }));
    expect(await screen.findByText('Surel kantor pegawai@contoh.bps.go.id · hanya baca')).toBeTruthy();
    expect(calls.filter((c) => c.method === 'POST').at(-1)?.body).toEqual({ username: 'pegawai@contoh.bps.go.id', password: 'benar' });
  });

  it('meminta kata sandi terbaru bila login tersimpan ditolak', async () => {
    stubFetch(() => json({ success: true, data: { ...connected, connection: { ...connected.connection!, connected: false, status: 'ERROR', lastErrorCode: 'AUTH_FAILED' } } }));
    renderPage();
    expect(await screen.findByText('Hubungkan ulang kotak surat')).toBeTruthy();
    expect((screen.getByLabelText('Alamat surel') as HTMLInputElement).value).toBe('pegawai@contoh.bps.go.id');
  });

  it('daftar, membuka surel, menyaring belum dibaca, dan memutus koneksi', async () => {
    const calls = stubFetch((url, init) => {
      if (url.pathname === '/api/v1/kotak-masuk' && init.method === 'DELETE') return new Response(null, { status: 204 });
      if (url.pathname === '/api/v1/kotak-masuk') return json({ success: true, data: connected });
      if (url.pathname === '/api/v1/kotak-masuk/pesan') {
        return json({ success: true, data: summaries, total: 1, unreadCount: 1, pagination: { page: 1, limit: 25, total: 1, totalPages: 1 } });
      }
      if (url.pathname === '/api/v1/kotak-masuk/pesan/12') {
        return json({ success: true, data: { ...summaries[0], to: [], cc: [], html: null, text: 'Mohon hadir', attachments: [] } });
      }
      return json({ error: 'tak terduga' }, 500);
    });
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: /Undangan Rapat/ }));
    expect(await screen.findByText('Mohon hadir')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Balas di webmail/ })).toBeTruthy();

    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Belum dibaca · 1' }));
    await waitFor(() => expect(calls.some((c) => c.url.pathname === '/api/v1/kotak-masuk/pesan' && c.url.searchParams.get('unread') === '1')).toBe(true));

    fireEvent.click(screen.getByRole('button', { name: 'Putuskan' }));
    const dialogConfirm = await screen.findAllByRole('button', { name: 'Putuskan' });
    fireEvent.click(dialogConfirm.at(-1)!);
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE')).toBe(true));
  });
});
