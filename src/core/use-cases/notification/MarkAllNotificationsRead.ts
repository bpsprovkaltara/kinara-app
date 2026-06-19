/**
 * Modul: Use case: MarkAllNotificationsRead
 * Tanggung jawab: Operasi bisnis tandai semua notifikasi milik user sebagai sudah dibaca.
 */

import { INotificationRepository } from '@/core/repositories/INotificationRepository';
import { ok, err } from '@/shared-kernel/result';
import { unexpectedDomainError } from '@/core/errors/domain-error';

export interface MarkAllNotificationsReadInput {
  userId: string;
}

/** Use case: MarkAllNotificationsReadUseCase. */
export class MarkAllNotificationsReadUseCase {
  constructor(private repo: INotificationRepository) {}

  /** Menjalankan logika use case; kembalikan jumlah notifikasi yang diperbarui. */
  async execute(input: MarkAllNotificationsReadInput) {
    try {
      const count = await this.repo.markAllReadForUser(input.userId);
      return ok({ count });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed to mark all notifications as read'));
    }
  }
}
