import { beforeEach, describe, expect, it, mock } from 'bun:test';
import { act, fireEvent, screen, within } from '@testing-library/react';
import type { PegawaiData } from '@/presentation/hooks/use-pegawai';
import { mockPageApi, renderPage } from './render-page';
import { openFilter, selectOption } from '../select-option';

const pegawai: PegawaiData = {
  id: 'pegawai-uji',
  userId: 'akun-uji',
  unitKerjaId: 'unit-uji',
  role: 'PEGAWAI',
  nip: '190001012000011011',
  namaLengkap: 'Pegawai Survei',
  email: 'survei@test.local',
  jabatan: 'Statistisi Ahli Pertama',
  jenisJabatan: 'FUNGSIONAL',
  golongan: 'III/a',
  tanggalMasuk: '2026-01-01',
  status: 'AKTIF',
  createdAt: '2026-01-01',
  updatedAt: '2026-01-01',
  unitKerja: { id: 'unit-uji', name: 'Unit Survei', code: 'SUR' },
};
const pegawaiHalamanKedua = { ...pegawai, id: 'pegawai-lain', namaLengkap: 'Pegawai Evaluasi' };
let readOnly: boolean;
let shouldFail: boolean;
const push = mock<(path: string) => void>(() => {});
const apiGet = mock(async (path: string, params?: Record<string, string>) => {
  if (path === '/pegawai') {
    if (shouldFail) throw new Error('Koneksi terputus');
    if (params?.status === 'NON_AKTIF') return { data: [], total: 0 };
    return { data: [params?.page === '2' ? pegawaiHalamanKedua : pegawai], total: 25 };
  }
  if (path === '/unit-kerja') return { data: [] };
  if (path === '/integrations/menara/sync') {
    return { data: { readOnly, isStale: true, lastSuccessAt: null } };
  }
  throw new Error(`Permintaan tidak tersedia di tes: ${path}`);
});
const apiPost = mock<(path: string, data: unknown) => Promise<{ data: Record<string, number> }>>(
  async () => ({ data: { created: 2, updated: 1, deactivated: 0 } }),
);

mockPageApi({ apiGet, apiPost });
mock.module('next/navigation', () => ({ useRouter: () => ({ push }) }));
mock.module('next-auth/react', () => ({
  useSession: () => ({ data: { user: { pegawai: { role: 'UMUM' } } } }),
}));
const { default: PegawaiPage } = await import('@/app/(dashboard)/pegawai/page');

beforeEach(() => {
  readOnly = true;
  shouldFail = false;
  apiGet.mockClear();
  apiPost.mockClear();
  push.mockClear();
});

describe('halaman Pegawai', () => {
  it('menampilkan data Menara yang usang dan menyembunyikan tambah serta hapus saat mode baca aktif', async () => {
    renderPage(<PegawaiPage />);

    expect(await screen.findByText('Data lebih dari 30 menit')).toBeTruthy();
    const row = within(await screen.findByRole('row', { name: /Pegawai Survei/ }));
    expect(row.getByText(pegawai.nip)).toBeTruthy();
    expect(row.queryByRole('button', { name: 'Hapus' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Tambah Pegawai' })).toBeNull();
    fireEvent.click(row.getByRole('button', { name: 'Lihat Detail' }));
    expect(push).toHaveBeenCalledWith(`/pegawai/${pegawai.id}`);
  });

  it('memuat halaman kedua dan mereset paginasi ketika status pegawai diganti', async () => {
    readOnly = false;
    renderPage(<PegawaiPage />);

    expect(await screen.findByRole('button', { name: 'Tambah Pegawai' })).toBeTruthy();
    const pagination = within(screen.getByRole('navigation', { name: 'Paginasi pegawai' }));
    await act(async () => {
      fireEvent.click(pagination.getByRole('button', { name: 'Selanjutnya' }));
    });
    expect(await screen.findByRole('row', { name: /Pegawai Evaluasi/ })).toBeTruthy();
    expect(apiGet).toHaveBeenCalledWith('/pegawai', { page: '2', limit: '20' });
    openFilter();
    await selectOption('Semua Status', 'Non-Aktif');

    expect(await screen.findByText('Tidak ada pegawai yang cocok dengan filter.')).toBeTruthy();
    expect(apiGet).toHaveBeenCalledWith('/pegawai', { page: '1', limit: '20', status: 'NON_AKTIF' });
  });

  it('menjalankan sinkronisasi inkremental dan menampilkan ringkasan hasil', async () => {
    renderPage(<PegawaiPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Sync dari Menara' }));
    expect(await screen.findByText('Sinkronisasi selesai: 2 baru, 1 diperbarui, 0 dinonaktifkan.')).toBeTruthy();
    expect(apiPost).toHaveBeenCalledWith('/integrations/menara/sync', { mode: 'incremental' });
  });

  it('mengulang permintaan daftar setelah pengguna memilih coba lagi', async () => {
    shouldFail = true;
    renderPage(<PegawaiPage />);

    expect(await screen.findByText('Gagal memuat data pegawai')).toBeTruthy();
    shouldFail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Coba lagi' }));
    expect(await screen.findByRole('row', { name: /Pegawai Survei/ })).toBeTruthy();
    expect(screen.queryByText('Gagal memuat data pegawai')).toBeNull();
  });
});
