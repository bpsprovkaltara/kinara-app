import { afterEach, describe, expect, it, mock } from 'bun:test';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

let activeRole = 'SUPER_ADMIN';
mock.module('next-auth/react', () => ({
  useSession: () => ({ status: 'authenticated', data: { user: { id: 'u1', pegawai: { id: 'p1', role: activeRole } } } }),
}));

const { default: IntegrasiWhatsappPage } = await import('@/app/(dashboard)/integrasi/whatsapp/page');

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });

function renderPage(data: unknown, status = 200) {
  const items = (data as { items?: unknown[] }).items ?? [];
  const fetchMock = mock(async () => Response.json(
    { success: status === 200, data, pagination: { page: 1, limit: 20, total: items.length, totalPages: 1 } },
    { status },
  ));
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <IntegrasiWhatsappPage />
    </QueryClientProvider>,
  );
  return fetchMock;
}

describe('halaman WhatsApp Gagal (/integrasi/whatsapp)', () => {
  it('menampilkan penerima, peristiwa, dan alasan dalam bahasa yang bisa ditindaklanjuti', async () => {
    renderPage({ configured: true, items: [
      { id: '1', event: 'PENUGASAN_BARU', status: 'FAILED', reason: 'recipient_missing_phone', createdAt: '2026-12-28T01:00:00Z', pegawaiNama: 'Pegawai Uji' },
      { id: '2', event: 'TENGGAT_BESOK', status: 'ACCEPTED', reason: null, createdAt: '2026-12-28T01:00:00Z', pegawaiNama: 'Pegawai Lain' },
    ] });
    expect(await screen.findByText('Pegawai Uji')).toBeTruthy();
    expect(screen.getByText('Penugasan baru')).toBeTruthy();
    expect(screen.getByText('Pegawai belum punya nomor WhatsApp yang sah di Menara')).toBeTruthy();
    expect(screen.getByText('Belum ada kabar hasil dari new-reminder')).toBeTruthy();
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('daftar kosong saat fitur mati menjelaskan pengaturan yang kurang', async () => {
    renderPage({ configured: false, items: [] });
    expect(await screen.findByText('Tidak ada pengiriman yang gagal.')).toBeTruthy();
    expect(screen.getByRole('note').textContent).toContain('NEW_REMINDER_API_KEY');
  });

  it('gagal memuat ditampilkan sebagai galat, bukan daftar kosong', async () => {
    renderPage({}, 500);
    expect((await screen.findByRole('alert')).textContent).toContain('Gagal memuat');
    expect(screen.getByRole('button', { name: 'Coba lagi' })).toBeTruthy();
  });

  it('peran lain tidak melihat isi dan tidak memanggil API', () => {
    activeRole = 'KEPALA';
    const fetchMock = renderPage({ configured: true, items: [] });
    expect(screen.getByText('Akses Terbatas')).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
    activeRole = 'SUPER_ADMIN';
  });
});
