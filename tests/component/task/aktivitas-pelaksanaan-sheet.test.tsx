import { beforeEach, describe, expect, it, mock } from 'bun:test';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { mockPageApi, renderPage } from '../pages/render-page';

type Bukti = Record<string, unknown> & { id: string };
let bukti: Bukti[];
let drive: { enabled: boolean; connection: { connected: boolean; status: string | null } | null };
let driveGagal: boolean;

const apiGet = mock(async (path: string) => {
  if (path === '/aktivitas/a1/lampiran') return { data: bukti };
  if (path === '/google-drive') return { data: drive };
  if (path.startsWith('/kategori-pekerjaan')) return { data: [] };
  throw new Error(`Permintaan tidak tersedia di tes: ${path}`);
});
const apiPost = mock(async (_path: string, _data: unknown) => {
  if (driveGagal) {
    const { ApiError } = await import('@/shared/lib/api-client');
    throw new ApiError('Google Drive sedang tidak dapat dipakai. Coba lagi.', 409, { reason: 'GOOGLE_DRIVE_UPLOAD_FAILED' });
  }
  return { data: {} };
});
const apiDelete = mock(async (_path: string): Promise<{ data: { fileLeftBehind: boolean } }> => ({ data: { fileLeftBehind: false } }));
const toast = { success: mock(), warning: mock(), error: mock() };

mockPageApi({ apiGet, apiPost, apiDelete });
mock.module('sonner', () => ({ toast }));
mock.module('@/presentation/hooks/use-upload', () => ({
  useUploadFile: () => ({
    mutateAsync: async (file: File) => ({ filePath: 'p1/foto.png', fileName: file.name, mimeType: file.type, sizeBytes: file.size }),
  }),
}));

const { AktivitasPelaksanaanSheet } = await import('@/presentation/components/task/aktivitas-pelaksanaan-sheet');

const satuBukti = (extra: Record<string, unknown> = {}): Bukti => ({
  id: 'l1', aktivitasId: 'a1', jenis: 'DOKUMEN', judul: 'Laporan', url: 'https://example.com/x', storage: 'GDRIVE',
  status: 'PENDING', canDelete: true, createdAt: '', updatedAt: '', ...extra,
});

function tampilkan(status = 'REVISI') {
  return renderPage(
    <AktivitasPelaksanaanSheet
      aktivitas={{ id: 'a1', name: 'Entri data', status }}
      isKetua={false}
      open
      onOpenChange={() => undefined}
    />,
  );
}

async function pilihBerkas() {
  await waitFor(() => expect(document.querySelector('input[type="file"]')).not.toBeNull());
  await screen.findByTestId('gdrive-option');
  fireEvent.change(document.querySelector('input[type="file"]')!, {
    target: { files: [new File(['x'], 'foto.png', { type: 'image/png' })] },
  });
  await screen.findByText('foto.png');
}

beforeEach(() => {
  bukti = [];
  drive = { enabled: true, connection: { connected: true, status: 'ACTIVE' } };
  driveGagal = false;
  for (const m of [apiPost, apiDelete, toast.success, toast.warning]) m.mockClear();
});

describe('Google Drive wajib untuk berkas', () => {
  it('menyembunyikan unggah berkas sampai Drive terhubung, tautan tetap bisa', async () => {
    drive = { enabled: true, connection: { connected: false, status: null } };
    tampilkan();
    expect(await screen.findByRole('link', { name: 'Hubungkan Google Drive' })).toBeTruthy();
    expect(document.querySelector('input[type="file"]')).toBeNull();

    fireEvent.change(screen.getByPlaceholderText('https://...'), { target: { value: 'https://example.com/bukti' } });
    fireEvent.click(screen.getByRole('button', { name: 'Simpan bukti' }));
    await waitFor(() => expect(apiPost).toHaveBeenCalledTimes(1));
    expect(apiPost.mock.calls[0][1]).toMatchObject({ jenis: 'LINK', url: 'https://example.com/bukti', storage: undefined });
  });

  it('tidak menyimpan ke Kinara saat Drive gagal; Coba lagi memakai berkas yang sama', async () => {
    driveGagal = true;
    tampilkan();
    await pilihBerkas();
    fireEvent.click(screen.getByRole('button', { name: 'Simpan bukti' }));
    const cobaLagi = await screen.findByRole('button', { name: 'Coba lagi' });
    expect(screen.getByText(/sedang tidak dapat dipakai/)).toBeTruthy();
    expect(apiPost).toHaveBeenCalledTimes(1);

    driveGagal = false;
    fireEvent.click(cobaLagi);
    await waitFor(() => expect(apiPost).toHaveBeenCalledTimes(2));
    expect(apiPost.mock.calls.map(([, data]) => data)).toEqual([
      expect.objectContaining({ filePath: 'p1/foto.png', storage: 'GDRIVE' }),
      expect.objectContaining({ filePath: 'p1/foto.png', storage: 'GDRIVE' }),
    ]);
  });

  it('izin kedaluwarsa saat mengunggah: ajakan sambung ulang tampil dan berkas bisa dibatalkan', async () => {
    driveGagal = true;
    tampilkan();
    await pilihBerkas();
    drive = { enabled: true, connection: { connected: false, status: 'ERROR' } };
    fireEvent.click(screen.getByRole('button', { name: 'Simpan bukti' }));
    expect(await screen.findByRole('link', { name: 'Sambungkan ulang' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Hapus file' }));
    await waitFor(() => expect(document.querySelector('input[type="file"]')).toBeNull());
    expect((screen.getByPlaceholderText('https://...') as HTMLInputElement).disabled).toBe(false);
  });

  it('server tanpa integrasi Drive tetap menerima berkas di Kinara', async () => {
    drive = { enabled: false, connection: null };
    tampilkan();
    await waitFor(() => expect(document.querySelector('input[type="file"]')).not.toBeNull());
    expect(screen.queryByTestId('gdrive-option')).toBeNull();
  });
});

describe('Hapus bukti dukung', () => {
  it('bukti ditolak menahan kirim verifikasi dan dihapus lewat konfirmasi', async () => {
    bukti = [satuBukti({ status: 'REJECTED', catatanRevisi: 'Foto buram' }), satuBukti({ id: 'l2', judul: 'Baru', canDelete: false })];
    tampilkan();
    expect(await screen.findByText('Hapus bukti yang ditolak sebelum mengirim verifikasi.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Kirim verifikasi' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Hapus bukti Baru' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Hapus bukti Laporan' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Hapus bukti dukung?' }));
    expect(apiDelete).not.toHaveBeenCalled();
    bukti = bukti.slice(1);
    fireEvent.click(dialog.getByRole('button', { name: 'Hapus' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(apiDelete.mock.calls[0][0]).toBe('/aktivitas/a1/lampiran/l1');
    expect(await screen.findByRole('button', { name: 'Kirim verifikasi' })).toBeTruthy();
  });

  it('memperingatkan bila berkas di Drive tertinggal', async () => {
    bukti = [satuBukti()];
    apiDelete.mockResolvedValueOnce({ data: { fileLeftBehind: true } });
    tampilkan();
    fireEvent.click(await screen.findByRole('button', { name: 'Hapus bukti Laporan' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Hapus' }));
    await waitFor(() => expect(toast.warning).toHaveBeenCalledWith(expect.stringContaining('Google Drive')));
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('menampilkan alasan server dan membiarkan dialog terbuka saat gagal', async () => {
    bukti = [satuBukti()];
    apiDelete.mockRejectedValueOnce(new Error('Bukti dukung baru saja berubah. Muat ulang lalu coba lagi'));
    tampilkan();
    fireEvent.click(await screen.findByRole('button', { name: 'Hapus bukti Laporan' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Hapus' }));
    expect(await screen.findByText(/baru saja berubah/)).toBeTruthy();
    expect(screen.getByRole('dialog', { name: 'Hapus bukti dukung?' })).toBeTruthy();
  });
});
