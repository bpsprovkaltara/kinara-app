import { beforeEach, describe, expect, it, mock } from 'bun:test';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { mockPageApi, renderPage } from './render-page';
import { openFilter, selectOption } from '../select-option';

const tim = { id: 'tim-uji', name: 'Tim Survei' };
const proyek = {
  id: '00000000-0000-4000-8000-000000000070', code: 'PRY-01', name: 'Survei Harga', rkKetua: { tim },
};
const pegawai = { id: '00000000-0000-4000-8000-000000000071', namaLengkap: 'Pegawai Survei', jabatan: 'Statistisi' };
const pegawaiLain = { id: '00000000-0000-4000-8000-000000000072', namaLengkap: 'Pegawai Luar Tim', jabatan: 'Pranata Komputer' };
const rk = {
  id: 'rk-anggota-uji', name: 'Pendataan Harga', code: 'RKA-01', status: 'DIAJUKAN', proyekId: proyek.id,
  anggota: [{ id: 'anggota-uji', pegawai }],
};
const rkHalamanKedua = { ...rk, id: 'rk-anggota-lanjutan', code: 'RKA-02', name: 'Pendataan Lanjutan' };
let ketuaTim: boolean;

const apiGet = mock(async (path: string, params?: Record<string, string>) => {
  if (path === '/rk-anggota') {
    if (params?.search) return { data: [], total: 0 };
    return { data: [params?.page === '2' ? rkHalamanKedua : rk], total: 25, pagination: { totalPages: 2 } };
  }
  if (path === '/proyek') return { data: [proyek] };
  if (path === '/pegawai') return { data: [pegawai, pegawaiLain] };
  if (path === `/tim/${tim.id}/anggota`) return { data: [{ pegawai, pegawaiId: pegawai.id, isKetua: ketuaTim }] };
  throw new Error(`Permintaan tidak tersedia di tes: ${path}`);
});
const apiPost = mock<(path: string, data: unknown) => Promise<{ data: typeof rk }>>(async () => ({ data: rk }));
const apiPatch = mock<(path: string, data: unknown) => Promise<{ data: typeof rk }>>(async () => ({ data: rk }));
mockPageApi({ apiGet, apiPost, apiPatch });
mock.module('next-auth/react', () => ({
  useSession: () => ({ data: { user: { pegawai: { id: pegawai.id, role: 'PEGAWAI' } } } }),
}));
const { default: RKAnggotaPage } = await import('@/app/(dashboard)/rk-anggota/page');

beforeEach(() => {
  ketuaTim = false;
  apiGet.mockClear();
  apiPost.mockClear();
  apiPatch.mockClear();
});

describe('halaman RK Anggota', () => {
  it('mengirim filter pencarian, status, dan proyek serta mereset halaman', async () => {
    renderPage(<RKAnggotaPage />);
    const row = within(await screen.findByRole('row', { name: /Pendataan Harga/ }));
    expect(await row.findByText('Survei Harga')).toBeTruthy();
    expect(row.getByText('Pegawai Survei')).toBeTruthy();

    openFilter();
    await selectOption('Semua Proyek', 'PRY-01 - Survei Harga');
    const nextPage = await screen.findByRole('button', { name: '2' });
    await act(async () => { fireEvent.click(nextPage); });
    expect(await screen.findByText('Pendataan Lanjutan')).toBeTruthy();
    expect(apiGet).toHaveBeenCalledWith('/rk-anggota', {
      proyekId: proyek.id, page: '2', limit: '20',
    });
    await selectOption('Semua Status', 'Diajukan');
    fireEvent.change(screen.getByPlaceholderText('Cari RK Anggota...'), { target: { value: '  harga  ' } });

    expect(await screen.findByText('Tidak ditemukan data yang sesuai dengan pencarian.')).toBeTruthy();
    expect(apiGet).toHaveBeenCalledWith('/rk-anggota', {
      proyekId: proyek.id, status: 'DIAJUKAN', search: 'harga', page: '1', limit: '20',
    });
  });

  it('membatasi pilihan pegawai pada tim proyek dan menyimpan RK tanpa kode manual', async () => {
    renderPage(<RKAnggotaPage />);
    await screen.findByText('Survei Harga');
    fireEvent.click(screen.getByRole('button', { name: 'Tambah RK Anggota' }));
    const form = within(screen.getByRole('dialog', { name: 'Tambah RK Anggota' }));
    await selectOption('Pilih Proyek', 'PRY-01 - Survei Harga');
    const proyekTrigger = form.getByRole('combobox', { name: 'Proyek' });
    await waitFor(() => expect(document.activeElement === proyekTrigger).toBe(true));
    await act(async () => { fireEvent.click(form.getByText('Pilih Pegawai (bisa lebih dari satu)')); });
    const memberOption = await screen.findByRole('option', { name: /Pegawai Survei/ });
    expect(screen.queryByRole('option', { name: /Pegawai Luar Tim/ })).toBeNull();
    fireEvent.click(memberOption);
    fireEvent.change(form.getByPlaceholderText('Nama Rencana Kinerja'), { target: { value: 'Verifikasi Harga' } });
    await act(async () => { fireEvent.click(form.getByRole('button', { name: 'Simpan' })); });

    expect(Boolean(form.queryByText('Code is required'))).toBe(false);
    expect(apiPost).toHaveBeenCalledWith('/rk-anggota', expect.objectContaining({
      proyekId: proyek.id, pegawaiIds: [pegawai.id], name: 'Verifikasi Harga', status: 'DRAFT',
    }));
    expect((apiPost.mock.calls[0]?.[1] as { code?: string }).code).toBeUndefined();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('tidak menawarkan persetujuan atau revisi kepada anggota biasa', async () => {
    renderPage(<RKAnggotaPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit RK Anggota' }));
    const form = within(screen.getByRole('dialog', { name: 'Edit RK Anggota' }));
    await act(async () => {
      fireEvent.pointerDown(form.getByRole('combobox', { name: 'Status' }), {
        button: 0, ctrlKey: false, pointerType: 'mouse',
      });
    });

    expect(screen.getByRole('option', { name: 'Diajukan' })).toBeTruthy();
    expect(screen.queryByRole('option', { name: 'Disetujui' })).toBeNull();
    expect(screen.queryByRole('option', { name: 'Revisi' })).toBeNull();
  });

  it('meneruskan revisi dari ketua tim proyek untuk RK yang dipilih', async () => {
    ketuaTim = true;
    renderPage(<RKAnggotaPage />);
    await screen.findByText('Survei Harga');
    fireEvent.click(screen.getByRole('button', { name: 'Edit RK Anggota' }));
    await selectOption('Diajukan', 'Revisi');
    const form = within(screen.getByRole('dialog', { name: 'Edit RK Anggota' }));
    await act(async () => { fireEvent.click(form.getByRole('button', { name: 'Simpan Perubahan' })); });

    await waitFor(() => expect(apiPatch).toHaveBeenCalledWith(`/rk-anggota/${rk.id}`, expect.objectContaining({
      status: 'REVISI',
    })));
  });
});
