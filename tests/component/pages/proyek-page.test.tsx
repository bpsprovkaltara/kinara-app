import { beforeEach, describe, expect, it, mock } from 'bun:test';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { Proyek } from '@/presentation/hooks/use-proyek';
import { mockPageApi, renderPage } from './render-page';
import { selectOption } from '../select-option';

const timA = { id: 'tim-a', name: 'Tim Survei' };
const timB = { id: 'tim-b', name: 'Tim Evaluasi' };
const rkA = { id: '00000000-0000-4000-8000-000000000041', code: 'RK-01', name: 'Survei', timId: timA.id, tim: timA };
const rkB = { id: '00000000-0000-4000-8000-000000000042', code: 'RK-02', name: 'Evaluasi', timId: timB.id, tim: timB };
const pegawaiA = { id: '00000000-0000-4000-8000-000000000043', namaLengkap: 'Pegawai Survei', jabatan: 'Statistisi' };
const pegawaiB = { id: '00000000-0000-4000-8000-000000000044', namaLengkap: 'Pegawai Evaluasi', jabatan: 'Statistisi' };
const proyek: Proyek = {
  id: 'proyek-uji',
  code: 'PRY-04',
  name: 'Survei Harga',
  status: 'DRAFT',
  rkKetuaId: rkA.id,
  picId: pegawaiA.id,
  sortOrder: 1,
  createdAt: '2026-01-01',
  updatedAt: '2026-01-01',
  rkKetua: rkA,
  pic: pegawaiA,
};
const apiGet = mock(async (path: string) => {
  if (path === '/proyek') return { data: [proyek], total: 1 };
  if (path === '/pegawai') return { data: [pegawaiA, pegawaiB] };
  if (path === '/rk-ketua') return { data: [rkA, rkB] };
  if (path === `/tim/${timA.id}/anggota`) return { data: [{ pegawai: pegawaiA }] };
  if (path === `/tim/${timB.id}/anggota`) return { data: [{ pegawai: pegawaiB }] };
  throw new Error(`Permintaan tidak tersedia di tes: ${path}`);
});
const apiPost = mock<(path: string, data: unknown) => Promise<{ data: Proyek }>>(async () => ({ data: proyek }));
const apiPatch = mock<(path: string, data: unknown) => Promise<{ data: Proyek }>>(async () => ({ data: proyek }));

mockPageApi({ apiGet, apiPost, apiPatch });
mock.module('next-auth/react', () => ({ useSession: () => ({ data: { user: { pegawai: { role: 'KEPALA' } } } }) }));
const { default: ProyekPage } = await import('@/app/(dashboard)/proyek/page');

beforeEach(() => {
  apiPost.mockClear();
  apiPatch.mockClear();
});

describe('halaman Proyek', () => {
  it('memindahkan fokus dan tampilan dari tabel ke board dengan tombol panah', async () => {
    renderPage(<ProyekPage />);

    expect(await screen.findByRole('row', { name: /Survei Harga/ })).toBeTruthy();
    const tableTab = screen.getByRole('tab', { name: 'Table' });
    const boardTab = screen.getByRole('tab', { name: 'Board' });
    expect(tableTab.getAttribute('aria-selected')).toBe('true');
    await act(async () => {
      fireEvent.keyDown(tableTab, { key: 'ArrowRight' });
    });

    expect(boardTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(boardTab);
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByText(proyek.name)).toBeTruthy();
  });

  it('mereset PIC saat tim RK Ketua berubah dan menyimpan proyek tanpa kode manual', async () => {
    renderPage(<ProyekPage />);
    await screen.findByRole('row', { name: /Survei Harga/ });
    fireEvent.click(screen.getByRole('button', { name: 'Tambah Proyek' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Tambah Proyek Baru' }));
    fireEvent.change(dialog.getByPlaceholderText('Nama proyek'), { target: { value: 'Evaluasi Survei' } });
    await selectOption('Pilih RK Ketua', 'RK-01 - Survei');
    await selectOption('Pilih Pegawai', 'Pegawai Survei - Statistisi');
    await selectOption('RK-01 - Survei', 'RK-02 - Evaluasi');

    expect(await dialog.findByText('Pilih Pegawai')).toBeTruthy();
    await selectOption('Pilih Pegawai', 'Pegawai Evaluasi - Statistisi');
    await act(async () => {
      fireEvent.click(dialog.getByRole('button', { name: 'Simpan Proyek' }));
    });

    expect(apiPost).toHaveBeenCalledWith('/proyek', expect.objectContaining({
      name: 'Evaluasi Survei', rkKetuaId: rkB.id, picId: pegawaiB.id, status: 'DRAFT',
    }));
    const payload = apiPost.mock.calls[0]?.[1] as { code?: string };
    expect(payload.code).toBeUndefined();
    expect(screen.queryByText('Tambah Proyek Baru')).toBeNull();
  });

  it('meneruskan perubahan status dari baris tabel ke proyek yang dipilih', async () => {
    renderPage(<ProyekPage />);

    const trigger = await screen.findByRole('button', { name: new RegExp(`ubah status proyek ${proyek.name}`, "i") });
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Berjalan' }));

    await waitFor(() => expect(apiPatch).toHaveBeenCalledWith(`/proyek/${proyek.id}`, { status: 'BERJALAN' }));
  });
});
