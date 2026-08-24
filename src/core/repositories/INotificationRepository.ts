/**
 * Modul: Repository: INotificationRepository.ts
 * Tanggung jawab: Kontrak akses data Notification (implementasi di infrastructure).
 */

import { Notification } from '../entities/Notification';

/** Parameter untuk query daftar notifikasi pengguna dengan pagination. */
export interface ListNotificationsParams {
  userId: string;
  skip: number;
  take: number;
}

/** Kontrak repository Notification. */
export interface INotificationRepository {
  /** Ambil notifikasi milik user dengan pagination; urut terbaru dulu. */
  findByUser(params: ListNotificationsParams): Promise<Notification[]>;
  /** Hitung total notifikasi milik user. */
  countByUser(userId: string): Promise<number>;
  /** Hitung notifikasi yang belum dibaca milik user. */
  countUnread(userId: string): Promise<number>;
  /** Cari satu notifikasi berdasarkan id; null bila tidak ditemukan. */
  findById(id: string): Promise<Notification | null>;
  /** Tandai semua notifikasi belum dibaca milik user sebagai sudah dibaca; kembalikan jumlah row terupdate. */
  markAllReadForUser(userId: string): Promise<number>;
  /** Tandai satu notifikasi sebagai sudah dibaca; kembalikan entity terbaru. */
  markRead(id: string): Promise<Notification>;
}
