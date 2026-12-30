/**
 * Kontrak data koneksi Kotak Masuk (IMAP) per pegawai (implementasi di infrastructure).
 */

export type MailInboxConnectionStatus = 'ACTIVE' | 'ERROR';

export interface MailInboxConnectionRecord {
  id: string;
  pegawaiId: string;
  username: string;
  passwordEncrypted: string | null;
  status: MailInboxConnectionStatus;
  lastErrorCode: string | null;
  connectedAt: Date;
}

export interface SaveMailInboxConnectionInput {
  pegawaiId: string;
  username: string;
  passwordEncrypted: string;
}

export interface IMailInboxConnectionRepository {
  findActiveByPegawai(pegawaiId: string): Promise<MailInboxConnectionRecord | null>;
  /** Menutup koneksi aktif lama (bila ada) lalu membuat yang baru dalam satu transaksi. */
  replaceActive(input: SaveMailInboxConnectionInput): Promise<MailInboxConnectionRecord>;
  markError(id: string, code: string): Promise<void>;
  markActive(id: string): Promise<void>;
  /** Soft delete dan hapus kata sandi terenkripsi. */
  revoke(id: string): Promise<void>;
}
