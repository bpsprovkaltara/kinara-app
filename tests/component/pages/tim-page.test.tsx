import { beforeEach, describe, expect, it, mock } from 'bun:test';
import { act, fireEvent, screen, within } from '@testing-library/react';
import type { Tim } from '@/presentation/hooks/use-tim';
import { mockPageApi, renderPage } from './render-page';

const tim: Tim = { id: 'tim-uji', name: 'Tim Survei', isActive: true, createdAt: '2026-01-01', updatedAt: '2026-01-01' };
const iku = { id: '00000000-0000-4000-8000-000000000050', code: 'IKU-01', name: 'Cakupan Pendataan' };
const ketua = {
  id: '00000000-0000-4000-8000-000000000051', namaLengkap: 'Ketua Uji',
  nip: '190001012000011012', status: 'AKTIF', jabatan: 'Statistisi',
};
const anggota = {
  id: '00000000-0000-4000-8000-000000000052', namaLengkap: 'Anggota Uji',
  nip: '190001012000011013', status: 'AKTIF', jabatan: 'Pranata Komputer',
};
const inactive = { ...anggota, id: 'pegawai-nonaktif', namaLengkap: 'Pegawai Nonaktif', status: 'NON_AKTIF' };
let role: 'KEPALA' | 'PEGAWAI';

const apiGet = mock(async (path: string) => {
  if (path === '/tim') return { data: [tim], total: 1 };
  if (path === '/pegawai') return { data: [ketua, anggota, inactive] };
  if (path === '/iku') return { data: [iku] };
  if (path === `/tim/${tim.id}/anggota`) return { data: [] };
  throw new Error(`Permintaan tidak tersedia di tes: ${path}`);
});
const apiPost = mock(async (path: string, data: unknown) => {
  if (path === '/tim') return { data: tim };
  if (path === `/tim/${tim.id}/anggota`) return { data };
  throw new Error(`Permintaan tidak tersedia di tes: ${path}`);
});

mockPageApi({ apiGet, apiPost });
mock.module('next-auth/react', () => ({ useSession: () => ({ data: { user: { pegawai: { role } } } }) }));
const { default: TimPage } = await import('@/app/(dashboard)/tim/page');

beforeEach(() => {
  role = 'KEPALA';
  apiPost.mockClear();
});

describe('halaman Tim', () => {
  it('menampilkan data tim kepada anggota dan menyembunyikan aksi pengelolaan tim', async () => {
    role = 'PEGAWAI';
    renderPage(<TimPage />);

    const row = within(await screen.findByRole('row', { name: /Tim Survei/ }));
    expect(row.getByText('Aktif')).toBeTruthy();
    expect(row.getByRole('button', { name: 'Kelola anggota tim Tim Survei' })).toBeTruthy();
    expect(row.queryByRole('button', { name: /Edit tim|Hapus tim|Tambah anggota/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Tambah Tim' })).toBeNull();
  });

  it('mengulang simpan tim yang gagal dan baru menambahkan anggota setelah tim tersimpan', async () => {
    apiPost.mockRejectedValueOnce(new Error('Gagal menyimpan tim'));
    renderPage(<TimPage />);
    await screen.findByRole('row', { name: /Tim Survei/ });
    fireEvent.click(screen.getByRole('button', { name: 'Tambah Tim' }));
    const info = within(screen.getByRole('dialog', { name: 'Buat Tim Baru' }));
    fireEvent.change(info.getByPlaceholderText('Contoh: Tim Survei Ekonomi'), { target: { value: 'Tim Survei Baru' } });
    fireEvent.click(await info.findByRole('checkbox', { name: 'IKU-01 - Cakupan Pendataan' }));
    fireEvent.click(info.getByText('Pilih ketua tim'));
    fireEvent.click(await screen.findByRole('option', { name: /Ketua Uji/ }));
    await act(async () => {
      fireEvent.click(info.getByRole('button', { name: 'Selanjutnya' }));
    });

    const members = within(screen.getByRole('dialog', { name: 'Pilih Anggota Tim Baru' }));
    expect(members.queryByRole('button', { name: /Ketua Uji|Pegawai Nonaktif/ })).toBeNull();
    fireEvent.click(members.getByRole('button', { name: /Anggota Uji/ }));
    const save = () => fireEvent.click(members.getByRole('button', { name: 'Simpan Tim (+1 Akun)' }));
    await act(async () => { save(); });

    expect(apiPost.mock.calls.map(([path]) => path)).toEqual(['/tim']);
    expect(screen.getByText('Pilih Anggota Tim Baru')).toBeTruthy();
    await act(async () => { save(); });

    expect(await screen.findByText('Tim berhasil disimpan!')).toBeTruthy();
    expect(apiPost).toHaveBeenNthCalledWith(2, '/tim', expect.objectContaining({
      name: 'Tim Survei Baru', ikuIds: [iku.id], ketuaPegawaiId: ketua.id, isActive: true,
    }));
    expect(apiPost).toHaveBeenNthCalledWith(3, `/tim/${tim.id}/anggota`, {
      pegawaiId: anggota.id,
      isKetua: false,
    });
    expect(apiPost).toHaveBeenCalledTimes(3);
  });
});
