/**
 * Modul: Use case: MarkNotificationRead
 * Tanggung jawab: Operasi bisnis tandai satu notifikasi sebagai sudah dibaca;
 *   cek keberadaan (404) lalu kepemilikan (403) sebelum update.
 */

import { INotificationRepository } from '@/core/repositories/INotificationRepository';
import { ok, err } from '@/shared-kernel/result';
import { NotFoundError, AuthorizationError, unexpectedDomainError } from '@/core/errors/domain-error';

export interface MarkNotificationReadInput {
  id: string;
  userId: string;
}

/** Use case: MarkNotificationReadUseCase. */
export class MarkNotificationReadUseCase {
  constructor(private repo: INotificationRepository) {}

  /** Menjalankan logika use case; kembalikan entity Notification yang sudah diperbarui. */
  async execute(input: MarkNotificationReadInput) {
    try {
      const notification = await this.repo.findById(input.id);

      // Cek keberadaan terlebih dahulu agar status 404 konsisten dengan route lama.
      if (!notification) {
        return err(new NotFoundError('Notification not found'));
      }

      // Cek kepemilikan setelah konfirmasi ada; status 403.
      if (notification.userId !== input.userId) {
        return err(new AuthorizationError('Forbidden'));
      }

      const updated = await this.repo.markRead(input.id);
      return ok(updated);
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed to mark notification as read'));
    }
  }
}
