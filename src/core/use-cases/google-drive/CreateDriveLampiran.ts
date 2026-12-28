/**
 * Modul: Use case: CreateDriveLampiran
 * Tanggung jawab: Memindahkan staged upload ke Drive pegawai lalu menyimpan tautannya
 *   sebagai lampiran. Panggilan Drive berjalan di luar transaksi DB; bila penyimpanan
 *   lampiran gagal, berkas Drive yang baru dibuat dihapus lagi.
 */

import { AktivitasLampiran } from '@/core/entities/AktivitasLampiran';
import { AuthorizationError, ConflictError, DomainError, unexpectedDomainError } from '@/core/errors/domain-error';
import { EvidenceStorage, EvidenceStorageError, StoredEvidence } from '@/core/ports/EvidenceStorage';
import { IDriveLampiranStore } from '@/core/repositories/IDriveLampiranStore';
import { err, ok, Result } from '@/shared-kernel/result';

export interface CreateDriveLampiranInput {
  aktivitasId: string;
  pegawaiId: string;
  jenis: string;
  judul: string;
  filePath: string;
}

/** Kode stabil di `details.reason`; staged upload belum terpakai sehingga klien bisa mencoba lagi. */
export const DRIVE_UPLOAD_FAILED = 'GOOGLE_DRIVE_UPLOAD_FAILED';

const FAILURE_MESSAGE: Record<EvidenceStorageError['reason'], string> = {
  NOT_CONNECTED: 'Google Drive belum terhubung. Hubungkan Google Drive sebelum mengunggah berkas.',
  RECONNECT_REQUIRED: 'Izin Google Drive kedaluwarsa. Sambungkan ulang Google Drive.',
  UPSTREAM_ERROR: 'Google Drive sedang tidak dapat dipakai. Coba lagi.',
};

/** `<awalan> - <judul>.<ext>` (awalan: `YYYY-MM - <nama aktivitas>`); ekstensi dari nama berkas asli. */
export function buildEvidenceFileName(prefix: string | null, judul: string, originalFileName: string): string {
  const dot = originalFileName.lastIndexOf('.');
  const ext = dot > 0 ? originalFileName.slice(dot).toLowerCase() : '';
  const title = judul.trim() || originalFileName.slice(0, dot > 0 ? dot : undefined) || 'Bukti dukung';
  const base = prefix?.trim() ? `${prefix.trim()} - ${title}` : title;
  // Garis miring tidak dilarang Drive, tetapi membingungkan saat berkas diunduh.
  const safe = base.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/[\\/]+/g, '-').replace(/\s+/g, ' ').slice(0, 200).trim();
  return `${safe}${ext}`;
}

export class CreateDriveLampiranUseCase {
  constructor(
    private readonly store: IDriveLampiranStore,
    private readonly storage: EvidenceStorage,
  ) {}

  async execute(input: CreateDriveLampiranInput): Promise<Result<AktivitasLampiran, DomainError>> {
    const staged = await this.store.loadStagedFile(input.filePath, input.pegawaiId);
    if (!staged) return err(new AuthorizationError('Staged upload tidak tersedia'));

    let stored: StoredEvidence;
    try {
      const location = await this.store.resolveLocation(input.aktivitasId);
      stored = await this.storage.store({
        pegawaiId: input.pegawaiId,
        folderPath: location.folderPath,
        file: {
          bytes: staged.bytes,
          mimeType: staged.mimeType,
          fileName: buildEvidenceFileName(location.fileNamePrefix, input.judul, staged.originalFileName),
        },
      });
    } catch (e) {
      // Galat tak dikenal diperlakukan sebagai gangguan layanan agar klien bisa mencoba lagi.
      const reason = e instanceof EvidenceStorageError ? e.reason : 'UPSTREAM_ERROR';
      return err(new ConflictError(FAILURE_MESSAGE[reason], { reason: DRIVE_UPLOAD_FAILED, storageFailure: reason }));
    }

    let lampiran: AktivitasLampiran;
    try {
      lampiran = await this.store.createConsumingStaged({
        aktivitasId: input.aktivitasId,
        pegawaiId: input.pegawaiId,
        jenis: input.jenis,
        judul: input.judul,
        stagedPath: staged.storedPath,
        originalFileName: staged.originalFileName,
        mimeType: staged.mimeType,
        sizeBytes: staged.sizeBytes,
        driveFileId: stored.fileId,
        url: stored.webViewLink,
      });
    } catch (e) {
      // Kompensasi: jangan tinggalkan berkas Drive tanpa lampiran.
      await this.storage.remove({ pegawaiId: input.pegawaiId, fileId: stored.fileId }).catch(() => undefined);
      if (e instanceof DomainError) return err(e);
      return err(unexpectedDomainError(e, 'Gagal menyimpan lampiran'));
    }

    // Salinan lokal sudah tidak dibutuhkan; kegagalan hapus tidak membatalkan lampiran.
    await this.store.deleteStagedFile(staged.storedPath).catch(() => undefined);
    return ok(lampiran);
  }
}
