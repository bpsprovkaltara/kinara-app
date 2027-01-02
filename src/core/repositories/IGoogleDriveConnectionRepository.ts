/**
 * Kontrak data koneksi Google Drive per pegawai (implementasi di infrastructure).
 */

export type GoogleDriveConnectionStatus = 'ACTIVE' | 'ERROR';

export interface GoogleDriveConnectionRecord {
  id: string;
  pegawaiId: string;
  googleSub: string;
  googleEmail: string | null;
  refreshTokenEncrypted: string | null;
  scope: string;
  rootFolderId: string | null;
  status: GoogleDriveConnectionStatus;
  lastErrorCode: string | null;
  connectedAt: Date;
}

export interface SaveGoogleDriveConnectionInput {
  pegawaiId: string;
  googleSub: string;
  googleEmail: string | null;
  refreshTokenEncrypted: string;
  scope: string;
}

export interface IGoogleDriveConnectionRepository {
  findActiveByPegawai(pegawaiId: string): Promise<GoogleDriveConnectionRecord | null>;
  /** Pegawai yang koneksi aktifnya (termasuk `ERROR`) memegang akun Google ini. */
  findHolderOfAccount(googleSub: string): Promise<string | null>;
  /** Pemilik koneksi yang tidak lagi boleh masuk Kinara (nonaktif, pensiun, pindah, atau terhapus). */
  findIneligiblePegawaiIds(): Promise<string[]>;
  /**
   * Menutup koneksi aktif lama (bila ada) lalu membuat yang baru dalam satu transaksi.
   * Mengembalikan data koneksi lama agar token-nya bisa di-revoke di luar transaksi, atau `null`
   * tanpa perubahan apa pun bila akun Google-nya dipegang pegawai lain.
   */
  replaceActive(input: SaveGoogleDriveConnectionInput): Promise<{
    connection: GoogleDriveConnectionRecord;
    previous: { googleSub: string; refreshTokenEncrypted: string | null } | null;
  } | null>;
  markError(id: string, code: string): Promise<void>;
  setRootFolder(id: string, rootFolderId: string): Promise<void>;
  /** Soft delete dan hapus token terenkripsi. */
  revoke(id: string): Promise<void>;
}
