/**
 * Kontrak data untuk membuat lampiran dari staged upload yang dipindah ke penyimpanan luar.
 */

import { AktivitasLampiran } from '../entities/AktivitasLampiran';

export interface StagedEvidenceFile {
  storedPath: string;
  originalFileName: string;
  mimeType: string;
  sizeBytes: bigint;
  bytes: Uint8Array;
}

export interface CreateExternalLampiranInput {
  aktivitasId: string;
  pegawaiId: string;
  jenis: string;
  judul: string;
  stagedPath: string;
  originalFileName: string;
  mimeType: string;
  sizeBytes: bigint;
  driveFileId: string;
  url: string;
}

export interface IDriveLampiranStore {
  /** Staged upload milik pegawai yang belum diklaim, beserta isinya; `null` bila tidak tersedia. */
  loadStagedFile(storedPath: string, pegawaiId: string): Promise<StagedEvidenceFile | null>;
  /** Folder `Tahun / Bulan / Proyek / Kegiatan` dan awalan nama berkas; lihat drive-location.ts. */
  resolveLocation(aktivitasId: string): Promise<{ folderPath: string[]; fileNamePrefix: string | null }>;
  /**
   * Membuat lampiran GDRIVE dan menghabiskan staged upload dalam satu transaksi DB.
   * Melempar AuthorizationError bila staged upload sudah diklaim pihak lain.
   */
  createConsumingStaged(input: CreateExternalLampiranInput): Promise<AktivitasLampiran>;
  /** Menghapus salinan lokal setelah transaksi selesai. */
  deleteStagedFile(storedPath: string): Promise<void>;
}
