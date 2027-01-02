import { beforeEach, describe, expect, it, mock } from 'bun:test';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { mockPageApi, renderPage } from '../pages/render-page';

const SAYA = '00000000-0000-4000-8000-000000000101';
type Bukti = Record<string, unknown> & { id: string };
let bukti: Bukti[];
let catatan: Record<string, unknown>[];
let drive: { enabled: boolean; connection: { connected: boolean; status: string | null } | null };
let gagalUnggah: (() => Error) | null;
let gagalSimpan: (() => Promise<Error>) | null;
let role: 'PEGAWAI' | 'AUDITOR';

const driveGagal = async () => {
  const { ApiError } = await import('@/shared/lib/api-client');
  return new ApiError('Google Drive sedang tidak dapat dipakai. Coba lagi.', 409, { reason: 'GOOGLE_DRIVE_UPLOAD_FAILED' });
};

const apiGet = mock(async (path: string, params?: Record<string, string>) => {
  if (path === '/aktivitas') return { data: params?.statusTautan === 'BELUM_TERTAUT,TERTAUT_RK_SKP' ? catatan : [] };
  if (path.endsWith('/lampiran')) return { data: bukti };
  if (path === '/google-drive') return { data: drive };
  throw new Error(`Permintaan tidak tersedia di tes: ${path}`);
});
const apiPost = mock(async (path: string, data: unknown) => {
  if (path === '/aktivitas') return { data: { id: 'baru', code: 'CTT-0002', status: 'TODO', ...(data as object) } };
  if (gagalSimpan) throw await gagalSimpan();
  return { data: {} };
});
const apiDelete = mock(async (_path: string) => ({ data: { fileLeftBehind: false } }));
const unggah = mock(async (file: File) => {
  if (gagalUnggah) throw gagalUnggah();
  return { filePath: `p1/${file.name}`, fileName: file.name, mimeType: file.type, sizeBytes: file.size };
});
const toast = { success: mock(), warning: mock(), error: mock(), info: mock() };

mockPageApi({ apiGet, apiPost, apiDelete });
mock.module('sonner', () => ({ toast }));
mock.module('@/presentation/hooks/use-upload', () => ({ useUploadFile: () => ({ mutateAsync: unggah }) }));
// happy-dom tidak mendekode gambar; perkecil foto diuji di tests/e2e/bukti-dukung-mobile.spec.ts.
let gagalProses = false;
mock.module('@/shared/utils/siapkan-berkas-bukti', () => ({
  siapkanBerkasBukti: async (file: File) => {
    if (gagalProses) throw new Error('Foto gagal diproses, jadi tidak diunggah.');
    return file;
  },
}));
mock.module('next-auth/react', () => ({
  useSession: () => ({ status: 'authenticated', data: { user: { pegawai: { id: SAYA, role } } } }),
}));

const { default: HariIniPage } = await import('@/app/(mobile)/m/page');

const catatanSaya = (extra: Record<string, unknown> = {}) => ({
  id: 'c1', code: 'CTT-0001', name: 'Rapat pagi', status: 'TODO', statusTautan: 'BELUM_TERTAUT', pegawaiId: SAYA, ...extra,
});
const satuBukti = (extra: Record<string, unknown> = {}): Bukti => ({
  id: 'l1', aktivitasId: 'c1', jenis: 'FOTO', judul: 'Foto rapat', url: 'https://drive.google.com/file/d/x/view', storage: 'GDRIVE',
  status: 'PENDING', canDelete: true, createdAt: '', updatedAt: '', ...extra,
});
const foto = (type = 'image/jpeg') => new File(['x'], 'image.jpg', { type });

async function bukaPanel() {
  renderPage(<HariIniPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Bukti dukung Rapat pagi' }));
  return within(await screen.findByRole('dialog', { name: 'Bukti dukung' }));
}

/** Memilih berkas lewat input tersembunyi di balik tombolnya. */
async function pilih(dialog: ReturnType<typeof within>, label: string, file: File) {
  await waitFor(() => expect((dialog.getByRole('button', { name: 'Ambil foto' }) as HTMLButtonElement).disabled).toBe(false));
  await act(async () => {
    fireEvent.change(dialog.getByLabelText(label), { target: { files: [file] } });
  });
}

beforeEach(() => {
  role = 'PEGAWAI';
  bukti = [];
  catatan = [catatanSaya()];
  drive = { enabled: true, connection: { connected: true, status: 'ACTIVE' } };
  gagalUnggah = null;
  gagalSimpan = null;
  gagalProses = false;
  for (const m of [apiPost, apiDelete, unggah, toast.success, toast.info]) m.mockClear();
});

describe('panel Bukti dukung di /m', () => {
  it('foto kamera langsung terunggah ke Google Drive dengan judul tanggal dan jam', async () => {
    const dialog = await bukaPanel();
    const kamera = dialog.getByLabelText('Foto dari kamera');
    expect(kamera.getAttribute('capture')).toBe('environment');
    await pilih(dialog, 'Foto dari kamera', foto());

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Bukti dukung terunggah.'));
    expect(apiPost).toHaveBeenCalledTimes(1);
    expect(apiPost.mock.calls[0]).toEqual(['/aktivitas/c1/lampiran', expect.objectContaining({
      jenis: 'FOTO', storage: 'GDRIVE', judul: expect.stringMatching(/^Foto \d{1,2} \S+ \d{4} \d{2}\.\d{2}$/),
    })]);
    expect(dialog.queryByRole('button', { name: 'Batalkan' })).toBeNull();
  });

  it('berkas memakai nama aslinya; jenis yang tidak didukung ditolak sebelum diunggah', async () => {
    const dialog = await bukaPanel();
    await pilih(dialog, 'Berkas bukti dukung', new File(['x'], 'klip.mov', { type: 'video/quicktime' }));
    expect(await dialog.findByText(/Format file tidak didukung/)).toBeTruthy();
    expect(unggah).not.toHaveBeenCalled();

    await pilih(dialog, 'Berkas bukti dukung', new File(['x'], 'Notulen rapat.pdf', { type: 'application/pdf' }));
    await waitFor(() => expect(apiPost).toHaveBeenCalledTimes(1));
    expect(apiPost.mock.calls[0][1]).toMatchObject({ jenis: 'DOKUMEN', judul: 'Notulen rapat' });
  });

  it('foto yang gagal diproses tidak dikirim', async () => {
    gagalProses = true;
    const dialog = await bukaPanel();
    await pilih(dialog, 'Foto dari kamera', foto());
    expect(await dialog.findByText(/Foto gagal diproses/)).toBeTruthy();
    expect(unggah).not.toHaveBeenCalled();
  });

  it('sinyal putus: berkas tetap tampil, panel tidak tertutup, dan Coba lagi mengirim ulang', async () => {
    gagalUnggah = () => new TypeError('Failed to fetch');
    const dialog = await bukaPanel();
    await pilih(dialog, 'Berkas bukti dukung', new File(['x'], 'nota.pdf', { type: 'application/pdf' }));
    expect(await dialog.findByText(/Koneksi terputus/)).toBeTruthy();
    fireEvent.click(dialog.getByRole('button', { name: 'Tutup' }));
    expect(toast.info).toHaveBeenCalled();
    expect(dialog.getByText('nota')).toBeTruthy();

    gagalUnggah = null;
    await act(async () => { fireEvent.click(dialog.getByRole('button', { name: 'Coba lagi' })); });
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(unggah).toHaveBeenCalledTimes(2);
  });

  it('Drive gagal: Coba lagi memakai berkas yang sudah sampai di server', async () => {
    gagalSimpan = driveGagal;
    const dialog = await bukaPanel();
    await pilih(dialog, 'Berkas bukti dukung', new File(['x'], 'nota.pdf', { type: 'application/pdf' }));
    expect(await dialog.findByText(/sedang tidak dapat dipakai/)).toBeTruthy();

    gagalSimpan = null;
    await act(async () => { fireEvent.click(dialog.getByRole('button', { name: 'Coba lagi' })); });
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(unggah).toHaveBeenCalledTimes(1);
    expect(apiPost).toHaveBeenCalledTimes(2);
  });

  it('izin Drive kedaluwarsa saat mengunggah: ajakan menyambungkan ulang tampil', async () => {
    gagalSimpan = driveGagal;
    const dialog = await bukaPanel();
    await dialog.findByText('Berkas disimpan ke Google Drive Anda');
    drive = { enabled: true, connection: { connected: false, status: 'ERROR' } };
    await pilih(dialog, 'Berkas bukti dukung', new File(['x'], 'nota.pdf', { type: 'application/pdf' }));
    expect(await dialog.findByRole('link', { name: 'Sambungkan ulang' })).toBeTruthy();
    expect(dialog.getByText('nota')).toBeTruthy();
  });

  it('Drive belum terhubung: hanya ajakan menghubungkan', async () => {
    drive = { enabled: true, connection: null };
    const dialog = await bukaPanel();
    expect(await dialog.findByRole('link', { name: 'Hubungkan Google Drive' })).toBeTruthy();
    expect(dialog.queryByRole('button', { name: 'Ambil foto' })).toBeNull();
  });

  it('daftar menampilkan catatan penolakan dan menghapus bukti yang diizinkan server', async () => {
    bukti = [satuBukti({ status: 'REJECTED', catatanRevisi: 'Foto buram' }), satuBukti({ id: 'l2', judul: 'Disetujui', status: 'APPROVED', canDelete: false })];
    const dialog = await bukaPanel();
    expect(await dialog.findByText('Foto buram')).toBeTruthy();
    expect(dialog.getByRole('link', { name: 'Buka bukti Foto rapat' }).getAttribute('href')).toContain('drive.google.com');
    expect(dialog.queryByRole('button', { name: 'Hapus bukti Disetujui' })).toBeNull();

    fireEvent.click(dialog.getByRole('button', { name: 'Hapus bukti Foto rapat' }));
    const konfirmasi = within(await screen.findByRole('dialog', { name: 'Hapus bukti dukung?' }));
    fireEvent.click(konfirmasi.getByRole('button', { name: 'Hapus' }));
    await waitFor(() => expect(apiDelete.mock.calls[0]?.[0]).toBe('/aktivitas/c1/lampiran/l1'));
  });

  it.each([
    ['aktivitas selesai', () => { catatan = [catatanSaya({ status: 'DONE' })]; }],
    ['catatan milik anggota yang dilihat ketua', () => { catatan = [catatanSaya({ pegawaiId: 'orang-lain' })]; }],
    ['auditor', () => { role = 'AUDITOR'; }],
  ])('%s: bukti hanya bisa dilihat', async (_nama, siapkan) => {
    siapkan();
    bukti = [satuBukti({ canDelete: false })];
    const dialog = await bukaPanel();
    expect(await dialog.findByText('Foto rapat')).toBeTruthy();
    expect(dialog.queryByRole('button', { name: 'Ambil foto' })).toBeNull();
  });
});

describe('foto di form Catat aktivitas', () => {
  async function catatDenganFoto() {
    renderPage(<HariIniPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Catat aktivitas' }));
    const form = within(await screen.findByRole('dialog', { name: 'Catat aktivitas' }));
    fireEvent.change(form.getByLabelText('Nama aktivitas'), { target: { value: 'Supervisi lapangan' } });
    await pilih(form, 'Foto dari kamera', foto());
    expect(await form.findByRole('button', { name: /^Batalkan Foto/ })).toBeTruthy();
    expect(unggah).not.toHaveBeenCalled();
    await act(async () => { fireEvent.click(form.getByRole('button', { name: 'Simpan' })); });
  }

  it('foto diunggah ke aktivitas yang baru tersimpan', async () => {
    await catatDenganFoto();
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Bukti dukung terunggah.'));
    expect(apiPost.mock.calls.map(([path]) => path)).toEqual(['/aktivitas', '/aktivitas/baru/lampiran']);
  });

  it('foto gagal: aktivitas tetap tersimpan sekali dan foto bisa dicoba lagi', async () => {
    gagalUnggah = () => new TypeError('Failed to fetch');
    await catatDenganFoto();
    const panel = within(await screen.findByRole('dialog', { name: 'Bukti dukung' }));
    fireEvent.click(await panel.findByRole('button', { name: 'Coba lagi' }));
    await waitFor(() => expect(unggah).toHaveBeenCalledTimes(2));
    expect(apiPost.mock.calls.map(([path]) => path)).toEqual(['/aktivitas']);
  });
});
