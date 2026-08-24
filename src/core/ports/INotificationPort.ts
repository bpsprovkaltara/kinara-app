/**
 * Modul: Port notifikasi domain
 * Tanggung jawab: Abstraksi pengiriman notifikasi agar core tidak bergantung Prisma.
 */

export type NotificationPayload = {
  title: string;
  message: string;
  link?: string;
};

/**
 * Port outbound untuk notifikasi ke user/pegawai/ketua tim.
 * Implementasi di infrastructure (Prisma notification table).
 */
export interface INotificationPort {
  notifyTimKetua(timId: string, payload: NotificationPayload): Promise<void>;
  notifyPegawaiById(pegawaiId: string, payload: NotificationPayload): Promise<void>;
}
