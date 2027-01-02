import { beforeEach, describe, expect, it, mock } from 'bun:test';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { KegiatanFormRecord } from '@/presentation/components/kegiatan/kegiatan-form-sheet';
import { mockPageApi, renderPage } from '../pages/render-page';

const proyek = { id: 'proyek-uji', code: 'PRY-01', name: 'Survei Harga' };
const barisRk = (id: string, code: string, name: string, aktivitasCount: number) => ({
  id, kegiatanId: 'kegiatan-uji', rkAnggotaId: id, rkAnggota: { code, name }, aktivitasCount,
});
const kegiatan: KegiatanFormRecord = {
  id: 'kegiatan-uji',
  proyekId: proyek.id,
  name: 'Pencacahan Pasar',
  description: 'Deskripsi lama',
  lokasi: 'Tarakan',
  startDate: '2026-12-01T00:00:00.000Z',
  endDate: '2026-12-10T00:00:00.000Z',
};

const rkProyek = [barisRk('rk-a', 'RKA-01', 'Pencacahan', 2), barisRk('rk-b', 'RKA-02', 'Pengolahan', 0)];
let ambilRk: () => Promise<unknown>;
const apiGet = mock(async (path: string) => {
  if (path === `/kegiatan/${kegiatan.id}/rk-anggota`) return ambilRk();
  throw new Error(`Permintaan tidak tersedia di tes: ${path}`);
});
const apiPost = mock<(path: string, data: unknown) => Promise<unknown>>(async () => ({ data: { id: 'baru' } }));
const apiPatch = mock<(path: string, data: unknown) => Promise<unknown>>(async () => ({ data: kegiatan }));

mockPageApi({ apiGet, apiPost, apiPatch });
mock.module('next-auth/react', () => ({ useSession: () => ({ data: null }) }));
const { KegiatanFormSheet } = await import('@/presentation/components/kegiatan/kegiatan-form-sheet');

function setup(props: { kegiatan?: KegiatanFormRecord; context: 'list' | 'project'; proyekId?: string }) {
  const onOpenChange = mock<(open: boolean) => void>(() => {});
  renderPage(
    <KegiatanFormSheet
      open
      onOpenChange={onOpenChange}
      kegiatan={props.kegiatan ?? null}
      proyekId={props.proyekId ?? proyek.id}
      context={props.context}
      proyekList={[proyek]}
    />,
  );
  return onOpenChange;
}

const nama = () => screen.getByLabelText(/^Nama Kegiatan/) as HTMLInputElement;

async function klik(name: string) {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name }));
  });
}

beforeEach(() => {
  ambilRk = async () => ({ data: rkProyek });
  apiPost.mockClear();
  apiPatch.mockClear();
});

describe('KegiatanFormSheet di detail proyek', () => {
  it('menyimpan semua isian, termasuk lokasi, output, metode, dan catatan', async () => {
    const onOpenChange = setup({ context: 'project' });
    fireEvent.change(nama(), { target: { value: 'Supervisi' } });
    for (const [label, value] of [['Lokasi', 'Nunukan'], ['Output', 'Laporan'], ['Metode', 'Kunjungan'], ['Catatan', 'Dua tim']]) {
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    }
    await klik('Tambah');

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(apiPost).toHaveBeenCalledTimes(1);
    expect(apiPost).toHaveBeenCalledWith('/kegiatan', expect.objectContaining({
      proyekId: proyek.id, name: 'Supervisi', lokasi: 'Nunukan', output: 'Laporan', metode: 'Kunjungan', catatan: 'Dua tim',
    }));
  });

  it('mengirim null untuk isian yang dikosongkan saat edit', async () => {
    const onOpenChange = setup({ context: 'project', kegiatan });
    await waitFor(() => expect(nama().value).toBe('Pencacahan Pasar'));
    fireEvent.change(screen.getByLabelText('Deskripsi'), { target: { value: '' } });
    await klik('Simpan');

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(apiPatch).toHaveBeenCalledWith(`/kegiatan/${kegiatan.id}`, expect.objectContaining({
      description: null, lokasi: 'Tarakan', startDate: '2026-12-01', endDate: '2026-12-10',
    }));
  });

  it('menolak nama kosong dengan pesan yang terlihat', async () => {
    setup({ context: 'project' });
    await klik('Tambah');
    expect(await screen.findByText('Nama kegiatan wajib diisi')).toBeTruthy();
    expect(apiPost).not.toHaveBeenCalled();
  });

  it('tetap terbuka dengan pesan saat penyimpanan gagal', async () => {
    apiPost.mockImplementationOnce(async () => { throw new Error('mati'); });
    const onOpenChange = setup({ context: 'project' });
    fireEvent.change(nama(), { target: { value: 'Supervisi' } });
    await klik('Tambah');
    expect(await screen.findByText('Kegiatan gagal disimpan. Silakan coba lagi.')).toBeTruthy();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(nama().value).toBe('Supervisi');
  });
});

describe('isian yang belum disimpan', () => {
  it('langsung menutup bila tidak ada yang berubah', async () => {
    const onOpenChange = setup({ context: 'project', kegiatan });
    await klik('Batal');
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.queryByText('Buang isian?')).toBeNull();
  });

  it('bertanya dulu, lalu melanjutkan atau membuang sesuai pilihan', async () => {
    const onOpenChange = setup({ context: 'project' });
    fireEvent.change(nama(), { target: { value: 'Belum disimpan' } });
    await klik('Batal');
    expect(await screen.findByText('Buang isian?')).toBeTruthy();
    expect(onOpenChange).not.toHaveBeenCalled();

    await klik('Lanjut mengisi');
    await waitFor(() => expect(screen.queryByText('Buang isian?')).toBeNull());
    expect(nama().value).toBe('Belum disimpan');
    expect(onOpenChange).not.toHaveBeenCalled();

    await klik('Batal');
    await klik('Buang');
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(apiPost).not.toHaveBeenCalled();
  });
});

describe('KegiatanFormSheet di daftar Kegiatan', () => {
  const daftarRk = () => within(screen.getByRole('region', { name: 'RK Anggota' }));

  it('edit hanya menampilkan RK Anggota yang dipakai aktivitas, tanpa pilihan', async () => {
    setup({ context: 'list', kegiatan });
    const item = await daftarRk().findByRole('listitem');
    expect(item.textContent).toContain('RKA-01 — Pencacahan');
    expect(item.textContent).toContain('2 aktivitas');
    expect(screen.queryByText(/RKA-02/)).toBeNull();
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('menjelaskan kapan RK Anggota muncul bila belum ada aktivitas', async () => {
    ambilRk = async () => ({ data: rkProyek.map((row) => ({ ...row, aktivitasCount: 0 })) });
    setup({ context: 'list', kegiatan });
    expect(await daftarRk().findByText(/^Belum ada\./)).toBeTruthy();
    expect(daftarRk().queryByRole('listitem')).toBeNull();
  });

  it('memberi tahu bila RK Anggota gagal dimuat', async () => {
    ambilRk = async () => { throw new Error('mati'); };
    setup({ context: 'list', kegiatan });
    expect((await daftarRk().findByRole('alert')).textContent).toBe('RK Anggota gagal dimuat.');
  });

  it('tambah tidak menawarkan RK Anggota dan hanya menyimpan kegiatan', async () => {
    const onOpenChange = setup({ context: 'list' });
    expect(screen.queryByText('RK Anggota')).toBeNull();
    fireEvent.change(nama(), { target: { value: 'Supervisi' } });
    await klik('Tambah');
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(apiPost.mock.calls.map(([path]) => path)).toEqual(['/kegiatan']);
  });

  it('mengubah pelaksanaan dan mengosongkan lokasi dari daftar', async () => {
    setup({ context: 'list', kegiatan });
    expect((screen.getByLabelText('Lokasi') as HTMLInputElement).value).toBe('Tarakan');
    for (const [label, value] of [['Lokasi', ''], ['Output', 'Laporan'], ['Metode', 'Daring'], ['Catatan', 'Pagi']]) {
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    }
    await klik('Simpan');
    await waitFor(() => expect(apiPatch.mock.calls[0]?.[1]).toMatchObject({
      lokasi: null, output: 'Laporan', metode: 'Daring', catatan: 'Pagi',
    }));
  });

  it('edit tidak mengirim lokasi yang tidak diubah', async () => {
    const onOpenChange = setup({ context: 'list', kegiatan });
    fireEvent.change(nama(), { target: { value: 'Pencacahan Pasar II' } });
    await klik('Simpan');

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    const [, body] = apiPatch.mock.calls[0];
    expect(body).toMatchObject({ name: 'Pencacahan Pasar II' });
    expect(body).not.toHaveProperty('lokasi');
    expect(apiPost).not.toHaveBeenCalled();
  });
});
