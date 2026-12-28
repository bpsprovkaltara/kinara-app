/**
 * Modul: Port pengiriman WhatsApp
 * Tanggung jawab: Menjaga core bebas dari HTTP dan bentuk respons new-reminder.
 */

export type OutgoingWhatsapp = {
  menaraPegawaiId: string;
  text: string;
  topic: string;
  idempotencyKey: string;
};

export type WhatsappSendOutcome =
  | { kind: 'ACCEPTED'; notificationId: string; status: 'ACCEPTED' | 'SENT' | 'FAILED' | 'EXPIRED'; reason: string | null }
  /** Permintaan ini tidak akan pernah diterima, mis. pegawai tanpa nomor. */
  | { kind: 'REJECTED'; reason: string }
  | { kind: 'RETRY'; reason: string };

export interface IWhatsappSender {
  /** Satu hasil per pesan dengan urutan yang sama. Tidak pernah melempar. */
  send(messages: OutgoingWhatsapp[]): Promise<WhatsappSendOutcome[]>;
}
