import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

mock.module('next-auth/react', () => ({
  useSession: () => ({ status: 'authenticated', data: { user: { id: 'u', pegawai: { id: 'kepala', role: 'KEPALA' } } } }),
}));
mock.module('next/navigation', () => ({
  useParams: () => ({ id: 'peg-1' }),
  useRouter: () => ({ push: () => undefined, refresh: () => undefined }),
  usePathname: () => '/pegawai/peg-1',
  useSearchParams: () => new URLSearchParams(),
}));
const { default: PegawaiDetailPage } = await import('@/app/(dashboard)/pegawai/[id]/page');

// Tahun lalu, agar triwulan bawaan selalu IV dan tes tidak bergantung pada tanggal hari ini.
const TAHUN = new Date().getFullYear() - 1;
const PEGAWAI = {
  id: 'peg-1', userId: 'u1', unitKerjaId: 'uk', role: 'PEGAWAI', nip: '199001012015011001', namaLengkap: 'Pegawai Uji',
  email: 'uji@test.local', jabatan: 'Statistisi', jenisJabatan: 'FUNGSIONAL', golongan: 'III/a', status: 'AKTIF',
  tanggalMasuk: '2015-01-01T00:00:00.000Z', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
};
const SKP = [
  {
    id: 's4', kipappSkpId: 'kipapp-s4', triwulan: 4, status: 'Sedang dibuat', syncedAt: '2026-12-31T01:00:00.000Z',
    rk: [{ id: 'r2', kipappRkId: 'kipapp-r2', rkTim: null, jumlahBuktiDukung: null, jenis: 'TAMBAHAN', nama: 'Membantu pelatihan', rkAtasan: null, namaTim: null, jumlahCapaian: 3, iki: [] }],
  },
];

const originalFetch = globalThis.fetch;
let skpStatus: number;
let skp: unknown[];
let skpUrls: string[];
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

beforeEach(() => {
  skpStatus = 200;
  skp = SKP;
  skpUrls = [];
  globalThis.fetch = mock(async (input: string) => {
    const url = new URL(input, 'http://localhost');
    if (url.pathname === '/api/v1/periode') return json({ success: true, data: [{ id: 'p', year: TAHUN, isActive: true }] });
    if (url.pathname === '/api/v1/pegawai/peg-1') return json({ success: true, data: PEGAWAI });
    if (url.pathname === '/api/v1/pegawai/peg-1/skp') {
      skpUrls.push(url.search);
      if (skpStatus !== 200) return json({ error: 'galat' }, skpStatus);
      return json({ success: true, data: url.searchParams.get('tahun') === String(TAHUN) ? skp : [] });
    }
    return json({ success: true, data: [] });
  }) as unknown as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = originalFetch;
});

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PegawaiDetailPage />
    </QueryClientProvider>,
  );
const bukaTab = async () => fireEvent.mouseDown(await screen.findByRole('tab', { name: 'SKP' }), { button: 0 });

describe('tab SKP pada detail pegawai', () => {
  it('menampilkan RK Tambahan dan jumlah capaian pegawai tanpa tombol Sinkron SKP', async () => {
    renderPage();
    await bukaTab();
    expect(await screen.findByText('Membantu pelatihan')).toBeTruthy();
    expect(screen.getByText('RK Tambahan (1)')).toBeTruthy();
    expect(screen.getByText('Capaian di KIPAPP: 3')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Sinkron SKP' })).toBeNull();
    expect(skpUrls).toContain(`?tahun=${TAHUN}`);

    fireEvent.mouseDown(screen.getByRole('tab', { name: 'TW II' }), { button: 0 });
    expect(await screen.findByText(`SKP triwulan II ${TAHUN} belum ada di Kinara`)).toBeTruthy();
  });

  it('menjelaskan bila pegawai belum pernah menyinkronkan SKP', async () => {
    skp = [];
    renderPage();
    await bukaTab();
    expect(await screen.findByText(`Belum ada SKP ${TAHUN} di Kinara`)).toBeTruthy();
  });

  it('menyembunyikan tab bila Sinkron SKP belum dibuka untuk pegawai itu', async () => {
    skpStatus = 403;
    renderPage();
    expect(await screen.findByRole('tab', { name: 'Kepegawaian' })).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('tab', { name: 'SKP' })).toBeNull());
  });
});
