/**
 * Modul: Repository: PrismaNotificationRepository
 * Tanggung jawab: Implementasi Prisma untuk Notification Repository.
 * Catatan: Notification tidak menggunakan soft-delete (tidak ada field deletedAt).
 */

import { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import {
  INotificationRepository,
  ListNotificationsParams,
} from '@/core/repositories/INotificationRepository';
import { Notification } from '@/core/entities/Notification';

export class PrismaNotificationRepository implements INotificationRepository {
  constructor(private prisma: PrismaClient) {}

  /** Petakan baris Prisma ke domain entity. */
  private toDomain(row: {
    id: string;
    userId: string;
    title: string;
    message: string;
    isRead: boolean;
    link: string | null;
    createdAt: Date;
  }): Notification {
    return new Notification({
      id: row.id,
      userId: row.userId,
      title: row.title,
      message: row.message,
      isRead: row.isRead,
      link: row.link,
      createdAt: row.createdAt,
    });
  }

  async findByUser(params: ListNotificationsParams): Promise<Notification[]> {
    const rows = await this.prisma.notification.findMany({
      where: { userId: params.userId },
      orderBy: { createdAt: 'desc' },
      skip: params.skip,
      take: params.take,
    });
    return rows.map((r) => this.toDomain(r));
  }

  async countByUser(userId: string): Promise<number> {
    return this.prisma.notification.count({ where: { userId } });
  }

  async countUnread(userId: string): Promise<number> {
    return this.prisma.notification.count({ where: { userId, isRead: false } });
  }

  async findById(id: string): Promise<Notification | null> {
    const row = await this.prisma.notification.findUnique({ where: { id } });
    return row ? this.toDomain(row) : null;
  }

  async markAllReadForUser(userId: string): Promise<number> {
    const result = await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
    return result.count;
  }

  async markRead(id: string): Promise<Notification> {
    const row = await this.prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });
    return this.toDomain(row);
  }
}
