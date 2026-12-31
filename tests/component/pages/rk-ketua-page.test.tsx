import { beforeEach, describe, expect, it, mock } from 'bun:test';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { RKKetua } from '@/presentation/hooks/use-rk-ketua';
import { mockPageApi, renderPage } from './render-page';
import { openFilter, selectOption } from '../select-option';

const tim = { id: '00000000-0000-4000-8000-000000000060', name: 'Tim Pendataan' };
const timLain = { id: '00000000-0000-4000-8000-000000000061', name: 'Tim Evaluasi' };
const iku = { id: '00000000-0000-4000-8000-000000000062', code: 'IKU-02', name: 'Cakupan Pendataan', timId: tim.id };
const rk: RKKetua = {
  id: 'rk-ketua-uji', code: 'RKK-02', name: 'Rencana Pendataan', description: 'Pendataan wilayah',
  status: 'DIAJUKAN', ikuId: iku.id, timId: tim.id, iku, tim, sortOrder: 1,
  createdAt: '2026-01-01', updatedAt: '2026-01-01', _count: { proyek: 2 },
};
let role: 'KEPALA' | 'PEGAWAI';

const apiGet = mock(async (path: string, params?: Record<string, string>) => {
  if (path === '/rk-ketua') return params?.timId === timLain.id ? { data: [], total: 0 } : { data: [rk], total: 1 };
  if (path === '/iku') return { data: [iku] };
  if (path === '/tim') {
    const timKetua = { ...tim, isActive: true, iku: [iku] };
    return { data: params?.ketuaPegawaiId ? [timKetua] : [timKetua, timLain] };
  }
  throw new Error(`Permintaan tidak tersedia di tes: ${path}`);
});
const apiPost = mock<(path: string, data: unknown) => Promise<{ data: RKKetua }>>(async () => ({ data: rk }));
const apiPatch = mock<(path: string, data: unknown) => Promise<{ data: RKKetua }>>(async () => ({ data: rk }));
mockPageApi({ apiGet, apiPost, apiPatch });
mock.module('next-auth/react', () => ({ useSession: () => ({ data: { user: { pegawai: { id: 'ketua-uji', role } } } }) }));
const { default: RKKetuaPage } = await import('@/app/(dashboard)/rk-ketua/page');

beforeEach(() => {
  // Ketua tim ber-role PEGAWAI; status ketua berasal dari keanggotaan tim.
  role = 'PEGAWAI';
  apiGet.mockClear();
  apiPost.mockClear();
  apiPatch.mockClear();
});

describe('halaman RK Ketua', () => {
  it('mencari dari nama IKU dan meneruskan filter IKU serta tim ke daftar', async () => {
    renderPage(<RKKetuaPage />);
    const row = within(await screen.findByRole('row', { name: /Rencana Pendataan/ }));
    expect(row.getByText('Diajukan')).toBeTruthy();
    const search = screen.getByPlaceholderText('Cari RK Ketua...');
    fireEvent.change(search, { target: { value: 'tidak ada' } });
    expect(await screen.findByText('Tidak ditemukan data yang sesuai dengan pencarian.')).toBeTruthy();
    fireEvent.change(search, { target: { value: 'CAKUPAN' } });
    expect(await screen.findByRole('row', { name: /Rencana Pendataan/ })).toBeTruthy();
    fireEvent.change(search, { target: { value: '' } });

    openFilter();
    await selectOption('Semua IKU', 'IKU-02 - Cakupan Pendataan');
    await selectOption('Semua Tim', 'Tim Evaluasi');

    expect(await screen.findByText('Belum ada RK Ketua')).toBeTruthy();
    expect(apiGet).toHaveBeenCalledWith('/rk-ketua', { ikuId: iku.id, timId: timLain.id });
  });

  it('ketua ber-role PEGAWAI menggunakan IKU timnya dan menyimpan RK tanpa kode manual', async () => {
    role = 'PEGAWAI';
    renderPage(<RKKetuaPage />);
    await screen.findByRole('row', { name: /Rencana Pendataan/ });
    fireEvent.click(screen.getByRole('button', { name: 'Tambah RK Ketua' }));
    const form = within(screen.getByRole('dialog', { name: 'Tambah RK Ketua Baru' }));
    await act(async () => { fireEvent.click(form.getByText('Pilih IKU...')); });
    fireEvent.click(await screen.findByRole('option', { name: /IKU-02/ }));
    expect(form.getByText(tim.name)).toBeTruthy();
    fireEvent.change(form.getByPlaceholderText('Nama rencana kinerja ketua'), { target: { value: 'Rencana Survei' } });
    await act(async () => { fireEvent.click(form.getByRole('button', { name: 'Simpan' })); });

    expect(Boolean(form.queryByText('Code is required'))).toBe(false);
    expect(apiPost).toHaveBeenCalledWith('/rk-ketua', expect.objectContaining({
      ikuId: iku.id, timId: tim.id, name: 'Rencana Survei', status: 'DRAFT',
    }));
    expect((apiPost.mock.calls[0]?.[1] as { code?: string }).code).toBeUndefined();
    expect(apiGet.mock.calls.some(([path]) => path === '/iku')).toBe(false);
    await waitFor(() => expect(screen.queryByText('Tambah RK Ketua Baru')).toBeNull());
  });

  it('membatasi status edit untuk ketua tim (bukan Kepala)', async () => {
    renderPage(<RKKetuaPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit RK Ketua' }));
    const form = within(screen.getByRole('dialog', { name: 'Edit RK Ketua' }));
    await act(async () => {
      fireEvent.pointerDown(form.getByRole('combobox', { name: 'Status' }), {
        button: 0, ctrlKey: false, pointerType: 'mouse',
      });
    });

    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Draft', 'Diajukan']);
    expect(apiPatch).not.toHaveBeenCalled();
  });

  it('meneruskan persetujuan KEPALA untuk RK yang dipilih', async () => {
    role = 'KEPALA';
    renderPage(<RKKetuaPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit RK Ketua' }));
    const form = within(screen.getByRole('dialog', { name: 'Edit RK Ketua' }));
    await act(async () => {
      fireEvent.pointerDown(form.getByRole('combobox', { name: 'Status' }), {
        button: 0, ctrlKey: false, pointerType: 'mouse',
      });
    });
    fireEvent.click(screen.getByRole('option', { name: 'Disetujui' }));
    await act(async () => { fireEvent.click(form.getByRole('button', { name: 'Simpan Perubahan' })); });

    await waitFor(() => expect(apiPatch).toHaveBeenCalledWith(`/rk-ketua/${rk.id}`, expect.objectContaining({
      status: 'DISETUJUI',
    })));
  });
});
