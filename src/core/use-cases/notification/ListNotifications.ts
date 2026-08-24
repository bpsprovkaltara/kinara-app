/**
 * Modul: Use case: ListNotifications
 * Tanggung jawab: Operasi bisnis List Notifikasi; kembalikan data, total, dan unreadCount.
 */

import { INotificationRepository } from '@/core/repositories/INotificationRepository';
import { ok, err } from '@/shared-kernel/result';
import { unexpectedDomainError } from '@/core/errors/domain-error';

export interface ListNotificationsInput {
  userId: string;
  skip: number;
  take: number;
}

/** Use case: ListNotificationsUseCase. */
export class ListNotificationsUseCase {
  constructor(private repo: INotificationRepository) {}

  /** Menjalankan logika use case; kembalikan daftar notifikasi beserta total dan unreadCount. */
  async execute(input: ListNotificationsInput) {
    try {
      const [data, total, unreadCount] = await Promise.all([
        this.repo.findByUser({ userId: input.userId, skip: input.skip, take: input.take }),
        this.repo.countByUser(input.userId),
        this.repo.countUnread(input.userId),
      ]);
      return ok({ data, total, unreadCount });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed to list notifications'));
    }
  }
}
