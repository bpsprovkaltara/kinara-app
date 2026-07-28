/**
 * Modul: Adapter notifikasi Prisma
 * Tanggung jawab: Implementasi INotificationPort memakai create-notification util.
 */

import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import type { INotificationPort, NotificationPayload } from '@/core/ports/INotificationPort';
import { notifyPegawaiById, notifyTimKetua } from '@/shared/utils/create-notification';

export class PrismaNotificationPort implements INotificationPort {
  constructor(private readonly prisma: PrismaClient) {}

  async notifyTimKetua(timId: string, payload: NotificationPayload): Promise<void> {
    await notifyTimKetua(this.prisma, timId, payload);
  }

  async notifyPegawaiById(pegawaiId: string, payload: NotificationPayload): Promise<void> {
    await notifyPegawaiById(this.prisma, pegawaiId, payload);
  }
}
