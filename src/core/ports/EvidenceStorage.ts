/**
 * Port penyimpanan bukti dukung di luar Kinara (saat ini Google Drive milik pegawai).
 * Adapter bisa diganti ke Shared Drive kantor tanpa mengubah alur lampiran.
 */

export interface EvidenceFile {
  bytes: Uint8Array;
  mimeType: string;
  fileName: string;
}

export interface StoredEvidence {
  fileId: string;
  /** Tautan lihat yang dibuka peninjau Kinara dan KIPAPP. */
  webViewLink: string;
}

export type EvidenceStorageFailure =
  /** Pegawai belum menghubungkan penyimpanan. */
  | 'NOT_CONNECTED'
  /** Izin dicabut atau kedaluwarsa; pegawai harus menghubungkan ulang. */
  | 'RECONNECT_REQUIRED'
  /** Layanan penyimpanan menolak atau tidak menjawab. */
  | 'UPSTREAM_ERROR';

export class EvidenceStorageError extends Error {
  constructor(readonly reason: EvidenceStorageFailure, message: string) {
    super(message);
    this.name = 'EvidenceStorageError';
  }
}

export interface EvidenceStorage {
  /** Menyimpan berkas di bawah `folderPath` dan membagikannya sebagai lihat saja. */
  store(input: { pegawaiId: string; file: EvidenceFile; folderPath: string[] }): Promise<StoredEvidence>;
  /** Menghapus berkas secara permanen; melempar galat bila tidak bisa dipastikan terhapus. */
  remove(input: { pegawaiId: string; fileId: string }): Promise<void>;
}
