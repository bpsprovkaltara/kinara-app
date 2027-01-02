import { beforeEach, describe, expect, it, mock } from 'bun:test';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { mockPageApi, renderPage } from '../pages/render-page';

const PEGAWAI_ID = '00000000-0000-4000-8000-000000000101';
let role: 'PEGAWAI' | 'AUDITOR';

const today = new Date();
const isoDay = (offset: number) => {
  const d = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate() + offset));
  return d.toISOString();
};

const aktivitas = (id: string, name: string, status: string, extra: Record<string, unknown> = {}) => ({
  id, code: `AKT-${id.slice(-2)}`, name, status, statusTautan: 'TERTAUT', ...extra,
});

const pagination = (total: number, page = 1, totalPages = 1) => ({
  page, limit: 20, total, totalPages, hasNextPage: page < totalPages, hasPreviousPage: page > 1,
});

const apiGet = mock(async (path: string, params?: Record<string, string>) => {
  if (path !== '/aktivitas') throw new Error(`Permintaan tidak tersedia di tes: ${path}`);
  if (params?.statusTautan === 'BELUM_TERTAUT,TERTAUT_RK_SKP') {
    return { data: [aktivitas('c1', 'Catatan rapat pagi', 'TODO', { code: 'CTT-0001', statusTautan: 'BELUM_TERTAUT' })] };
  }
  if (params?.status === 'IN_PROGRESS') {
    return { data: [aktivitas('a1', 'Entri data Sakernas', 'IN_PROGRESS', { dueDate: isoDay(0), kegiatan: { name: 'Pengolahan' } })] };
  }
  if (params?.status === 'REVISI') return { data: [] };
  if (params?.status === 'DONE') return { data: [], pagination: pagination(0) };
  return {
    data: [
      aktivitas('a2', 'Laporan bulanan', 'TODO', { dueDate: isoDay(-2) }),
      aktivitas('a3', 'Rekap selesai', 'DONE', { dueDate: isoDay(-5) }),
    ],
    pagination: pagination(21, Number(params?.page ?? 1), 2),
  };
});
const apiPost = mock(async (_path: string, data: unknown) => ({ data: { id: 'baru', ...(data as object) } }));

mockPageApi({ apiGet, apiPost });
mock.module('next-auth/react', () => ({
  useSession: () => ({ status: 'authenticated', data: { user: { pegawai: { id: PEGAWAI_ID, role } } } }),
}));
mock.module('next/navigation', () => ({ usePathname: () => '/m' }));

const { default: HariIniPage } = await import('@/app/(mobile)/m/page');
const { default: TugasSayaPage } = await import('@/app/(mobile)/m/tugas/page');

beforeEach(() => {
  role = 'PEGAWAI';
  apiGet.mockClear();
  apiPost.mockClear();
});

describe('halaman mobile Hari ini', () => {
  it('menampilkan tugas berjalan dengan tenggat dan catatan belum tertaut', async () => {
    renderPage(<HariIniPage />);

    const berjalan = within(await screen.findByRole('region', { name: 'Sedang dikerjakan' }));
    expect(await berjalan.findByText('Entri data Sakernas')).toBeTruthy();
    expect(berjalan.getByText('Pengolahan')).toBeTruthy();
    expect(berjalan.getByText('Tenggat hari ini')).toBeTruthy();

    const catatan = within(screen.getByRole('region', { name: 'Catatan terbaru' }));
    expect(await catatan.findByText('Catatan rapat pagi')).toBeTruthy();
    expect(catatan.getByText('Belum tertaut ke RK')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Perlu revisi' })).toBeNull();

    expect(apiGet).toHaveBeenCalledWith('/aktivitas', expect.objectContaining({ pegawaiId: PEGAWAI_ID, status: 'IN_PROGRESS' }));
    // Catatan belum tertaut mengandalkan scope server, sama seperti /task.
    const catatanCall = apiGet.mock.calls.find(([, params]) => params?.statusTautan === 'BELUM_TERTAUT,TERTAUT_RK_SKP');
    expect(catatanCall?.[1]?.pegawaiId).toBeUndefined();
  });

  it('menyimpan Catat aktivitas sebagai aktivitas belum tertaut untuk tanggal hari ini', async () => {
    renderPage(<HariIniPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Catat aktivitas' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Catat aktivitas' }));

    await act(async () => {
      fireEvent.click(dialog.getByRole('button', { name: 'Simpan' }));
    });
    expect(await dialog.findByText('Nama aktivitas wajib diisi')).toBeTruthy();
    expect(apiPost).not.toHaveBeenCalled();

    fireEvent.change(dialog.getByLabelText('Nama aktivitas'), { target: { value: 'Rapat koordinasi SE2026' } });
    await act(async () => {
      fireEvent.click(dialog.getByRole('button', { name: 'Simpan' }));
    });

    const tanggal = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0')].join('-');
    await waitFor(() => expect(apiPost).toHaveBeenCalledWith('/aktivitas', {
      name: 'Rapat koordinasi SE2026', startDate: tanggal, dueDate: tanggal,
    }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Catat aktivitas' })).toBeNull());
  });

  it('menyembunyikan Catat aktivitas dari auditor', async () => {
    role = 'AUDITOR';
    renderPage(<HariIniPage />);
    await screen.findByText('Entri data Sakernas');
    expect(screen.queryByRole('button', { name: 'Catat aktivitas' })).toBeNull();
  });
});

describe('halaman mobile Tugas saya', () => {
  it('memuat tugas milik pegawai, menyaring status di server, dan berpindah halaman', async () => {
    renderPage(<TugasSayaPage />);

    expect(await screen.findByText('Laporan bulanan')).toBeTruthy();
    expect(screen.getByText('Lewat tenggat 2 hari')).toBeTruthy();
    // Aktivitas selesai tidak diberi label lewat tenggat.
    expect(screen.getByText('Rekap selesai')).toBeTruthy();
    expect(screen.queryByText('Lewat tenggat 5 hari')).toBeNull();
    expect(screen.getByText('Halaman 1 dari 2')).toBeTruthy();
    expect(apiGet).toHaveBeenLastCalledWith('/aktivitas', expect.objectContaining({ pegawaiId: PEGAWAI_ID, page: 1, limit: 20 }));

    fireEvent.click(screen.getByRole('button', { name: 'Berikutnya' }));
    await waitFor(() => expect(apiGet).toHaveBeenLastCalledWith('/aktivitas', expect.objectContaining({ page: 2 })));

    fireEvent.click(screen.getByRole('button', { name: 'Selesai' }));
    expect(screen.getByRole('button', { name: 'Selesai' }).getAttribute('aria-pressed')).toBe('true');
    await waitFor(() => expect(apiGet).toHaveBeenLastCalledWith('/aktivitas', expect.objectContaining({ status: 'DONE', page: 1 })));
    expect(await screen.findByText('Tidak ada tugas dengan status ini.')).toBeTruthy();
  });
});
