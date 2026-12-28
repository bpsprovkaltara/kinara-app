/**
 * Modul: Repository port: antrean pesan WhatsApp
 * Tanggung jawab: Kontrak ambil, simpan hasil, dan daftar kegagalan.
 */

import type { WhatsappMessageEvent, WhatsappMessageStatus, WhatsappResult } from '@/core/services/whatsapp-message';

export type ClaimedWhatsappMessage = {
  id: string;
  event: WhatsappMessageEvent;
  menaraPegawaiId: string | null;
  hasDeviceToken: boolean;
  /** Termasuk percobaan ini. */
  attemptCount: number;
  createdAt: Date;
};

export type FailedWhatsappMessage = {
  id: string;
  event: WhatsappMessageEvent;
  status: WhatsappMessageStatus;
  reason: string | null;
  createdAt: Date;
  pegawaiNama: string;
};

export interface IWhatsappMessageStore {
  /** Pesan PENDING tertua yang jatuh tempo; percobaan berikutnya langsung dijadwalkan supaya proses lain tidak mengambilnya. */
  claimDue(now: Date, limit: number): Promise<ClaimedWhatsappMessage[]>;
  saveOutcome(
    id: string,
    outcome: { status: WhatsappMessageStatus; reason: string | null; notificationId?: string },
  ): Promise<void>;
  /**
   * Hasil dari callback. SENT hanya berlaku dari ACCEPTED, jadi SENT yang terlambat tidak
   * menghapus kegagalan. `false` bila `notificationId` tidak dikenal.
   */
  recordResult(notificationId: string, status: WhatsappResult, reason: string | null): Promise<boolean>;
  /** FAILED, EXPIRED, dan ACCEPTED yang tidak berubah sejak `noNewsSince`. */
  listFailures(filter: { skip: number; take: number; noNewsSince: Date }): Promise<{ rows: FailedWhatsappMessage[]; total: number }>;
}
