import { describe, expect, it, vi } from 'bun:test';
import { AktivitasLampiran } from '@/core/entities/AktivitasLampiran';
import { AuthorizationError } from '@/core/errors/domain-error';
import { EvidenceStorageError } from '@/core/ports/EvidenceStorage';
import {
  buildEvidenceFileName,
  CreateDriveLampiranUseCase,
  DRIVE_UPLOAD_FAILED,
} from '@/core/use-cases/google-drive/CreateDriveLampiran';
import { buildDriveLocation, TANPA_KEGIATAN, TANPA_PROYEK } from '@/core/use-cases/google-drive/drive-location';
import { createLampiranSchema } from '@/shared/validations/aktivitas-lampiran.validation';

const staged = {
  storedPath: 'staged/p1/a.pdf', originalFileName: 'Laporan Final.PDF', mimeType: 'application/pdf',
  sizeBytes: 3n, bytes: new Uint8Array([1, 2, 3]),
};

function lampiran() {
  return new AktivitasLampiran({
    id: 'l1', aktivitasId: 'a1', jenis: 'DOKUMEN', judul: 'Laporan', url: 'https://drive.google.com/file/d/f1/view',
    status: 'PENDING', storage: 'GDRIVE', driveFileId: 'f1', createdAt: new Date(), updatedAt: new Date(),
  });
}

function setup() {
  const store = {
    loadStagedFile: vi.fn().mockResolvedValue(staged),
    resolveLocation: vi.fn().mockResolvedValue({ folderPath: ['Periode 2026', 'Tim IPDS'], fileNamePrefix: 'AKT-1' }),
    createConsumingStaged: vi.fn().mockResolvedValue(lampiran()),
    deleteStagedFile: vi.fn().mockResolvedValue(undefined),
  };
  const storage = {
    store: vi.fn().mockResolvedValue({ fileId: 'f1', webViewLink: 'https://drive.google.com/file/d/f1/view' }),
    remove: vi.fn().mockResolvedValue(undefined),
  };
  return { store, storage, useCase: new CreateDriveLampiranUseCase(store, storage) };
}

const input = { aktivitasId: 'a1', pegawaiId: 'p1', jenis: 'DOKUMEN', judul: 'Laporan', filePath: staged.storedPath };

describe('CreateDriveLampiranUseCase', () => {
  it('mengunggah ke Drive, menyimpan tautan, lalu menghapus salinan lokal', async () => {
    const { store, storage, useCase } = setup();
    const result = await useCase.execute(input);
    expect(result.ok).toBe(true);
    expect(storage.store).toHaveBeenCalledWith({
      pegawaiId: 'p1',
      folderPath: ['Periode 2026', 'Tim IPDS'],
      file: { bytes: staged.bytes, mimeType: 'application/pdf', fileName: 'AKT-1 - Laporan.pdf' },
    });
    expect(store.createConsumingStaged).toHaveBeenCalledWith(expect.objectContaining({
      driveFileId: 'f1', url: 'https://drive.google.com/file/d/f1/view', stagedPath: staged.storedPath, sizeBytes: 3n,
    }));
    expect(store.deleteStagedFile).toHaveBeenCalledWith(staged.storedPath);
  });

  it('menolak staged upload yang tidak tersedia tanpa menyentuh Drive', async () => {
    const { store, storage, useCase } = setup();
    store.loadStagedFile.mockResolvedValue(null);
    const result = await useCase.execute(input);
    expect(result).toMatchObject({ ok: false, error: { code: 'AUTHORIZATION_ERROR' } });
    expect(storage.store).not.toHaveBeenCalled();
  });

  it('mengembalikan CONFLICT dengan reason agar klien jatuh ke unggahan lokal', async () => {
    for (const [thrown, failure] of [
      [new EvidenceStorageError('RECONNECT_REQUIRED', 'x'), 'RECONNECT_REQUIRED'],
      [new Error('jaringan'), 'UPSTREAM_ERROR'],
    ] as const) {
      const { store, storage, useCase } = setup();
      storage.store.mockRejectedValue(thrown);
      const result = await useCase.execute(input);
      expect(result).toMatchObject({
        ok: false,
        error: { code: 'CONFLICT', details: { reason: DRIVE_UPLOAD_FAILED, storageFailure: failure } },
      });
      expect(store.createConsumingStaged).not.toHaveBeenCalled();
    }
  });

  it('menghapus berkas Drive bila lampiran gagal disimpan', async () => {
    const claimed = setup();
    claimed.store.createConsumingStaged.mockRejectedValue(new AuthorizationError('Staged upload tidak tersedia'));
    const first = await claimed.useCase.execute(input);
    expect(first).toMatchObject({ ok: false, error: { code: 'AUTHORIZATION_ERROR' } });
    expect(claimed.storage.remove).toHaveBeenCalledWith({ pegawaiId: 'p1', fileId: 'f1' });
    expect(claimed.store.deleteStagedFile).not.toHaveBeenCalled();

    const dbDown = setup();
    dbDown.store.createConsumingStaged.mockRejectedValue(new Error('db mati'));
    dbDown.storage.remove.mockRejectedValue(new Error('drive juga mati'));
    const second = await dbDown.useCase.execute(input);
    expect(second).toMatchObject({ ok: false, error: { code: 'APPLICATION_ERROR' } });
  });

  it('tetap berhasil bila salinan lokal gagal dihapus', async () => {
    const { store, useCase } = setup();
    store.deleteStagedFile.mockRejectedValue(new Error('ENOENT'));
    expect((await useCase.execute(input)).ok).toBe(true);
  });

  it('menyusun nama berkas dari kode, judul, dan ekstensi asli', () => {
    expect(buildEvidenceFileName('A1', 'Laporan', 'x.PDF')).toBe('A1 - Laporan.pdf');
    expect(buildEvidenceFileName(null, '  ', 'Notulen rapat.docx')).toBe('Notulen rapat.docx');
    expect(buildEvidenceFileName(' ', 'a/b\\c', 'tanpa-ekstensi')).toBe('a-b-c');
    expect(buildEvidenceFileName(null, '', '')).toBe('Bukti dukung');
    expect(buildEvidenceFileName('2026-12 - Rapat', 'Notulen\n\tfinal', 'a.pdf')).toBe('2026-12 - Rapat - Notulen final.pdf');
  });
});

describe('createLampiranSchema storage', () => {
  it('GDRIVE hanya untuk berkas yang diunggah', () => {
    const base = { jenis: 'DOKUMEN', judul: 'x' };
    expect(createLampiranSchema.safeParse({ ...base, filePath: 'staged/a.pdf', storage: 'GDRIVE' }).success).toBe(true);
    expect(createLampiranSchema.safeParse({ ...base, url: 'https://a.test', storage: 'GDRIVE' }).success).toBe(false);
    expect(createLampiranSchema.safeParse({ ...base, filePath: 'staged/a.pdf', storage: 'S3' }).success).toBe(false);
  });
});

describe('buildDriveLocation', () => {
  it('memakai bulan tenggat aktivitas, seperti laporan bulanan', () => {
    expect(buildDriveLocation({
      dueDate: new Date('2026-03-31T00:00:00Z'), createdAt: new Date('2026-01-05T00:00:00Z'),
      proyekName: ' Sakernas Agustus ', kegiatanName: 'Pencacahan', aktivitasName: ' Entri dokumen ',
    })).toEqual({
      folderPath: ['2026', '03 - Maret', 'Sakernas Agustus', 'Pencacahan'],
      fileNamePrefix: '2026-03 - Entri dokumen',
    });
  });

  it('jatuh ke tanggal dibuat dan folder pengganti bila aktivitas belum tertaut', () => {
    expect(buildDriveLocation({
      dueDate: null, createdAt: new Date('2026-12-24T10:00:00Z'),
      proyekName: null, kegiatanName: '  ', aktivitasName: 'Rapat',
    })).toEqual({
      folderPath: ['2026', '12 - Desember', TANPA_PROYEK, TANPA_KEGIATAN],
      fileNamePrefix: '2026-12 - Rapat',
    });
  });
});
