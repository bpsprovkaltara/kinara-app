/**
 * Modul: Port: MailboxGateway
 * Tanggung jawab: Membaca kotak surat kantor (INBOX) atas nama satu pegawai.
 *   Core tidak mengenal IMAP; implementasi ada di infrastructure.
 */

export interface MailboxCredentials {
  username: string;
  password: string;
}

export interface MailAddress {
  name: string | null;
  address: string | null;
}

export interface MailSummary {
  uid: number;
  from: MailAddress | null;
  subject: string;
  /** ISO 8601. */
  date: string | null;
  seen: boolean;
  hasAttachments: boolean;
  sizeBytes: number;
}

export interface MailListQuery {
  page: number;
  limit: number;
  unreadOnly: boolean;
  search?: string;
}

export interface MailListResult {
  items: MailSummary[];
  total: number;
  unreadCount: number;
}

export interface MailAttachmentInfo {
  index: number;
  filename: string;
  mimeType: string;
  sizeBytes: number;
}

export interface MailDetail {
  uid: number;
  from: MailAddress | null;
  to: MailAddress[];
  cc: MailAddress[];
  subject: string;
  date: string | null;
  /** HTML mentah dari pengirim (gambar cid: sudah disematkan); WAJIB disanitasi sebelum ditampilkan. */
  html: string | null;
  text: string | null;
  attachments: MailAttachmentInfo[];
}

export interface MailAttachmentContent {
  filename: string;
  mimeType: string;
  content: Uint8Array;
}

/** Galat yang perlu dibedakan pemanggil; selain ini dianggap server tidak terjangkau. */
export type MailboxErrorCode = 'AUTH_FAILED' | 'UNAVAILABLE' | 'NOT_FOUND' | 'TOO_LARGE';

export class MailboxError extends Error {
  constructor(readonly code: MailboxErrorCode, message: string) {
    super(message);
    this.name = 'MailboxError';
  }
}

export interface IMailboxGateway {
  /** Mencoba login lalu keluar; melempar MailboxError AUTH_FAILED bila ditolak. */
  verify(credentials: MailboxCredentials): Promise<void>;
  list(credentials: MailboxCredentials, query: MailListQuery): Promise<MailListResult>;
  /** Membuka surel; menandai terbaca bila `markSeen`. */
  read(credentials: MailboxCredentials, uid: number, options: { markSeen: boolean }): Promise<MailDetail>;
  attachment(credentials: MailboxCredentials, uid: number, index: number): Promise<MailAttachmentContent>;
}
