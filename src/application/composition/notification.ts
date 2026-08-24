/**
 * Modul: Composition: notification.ts
 * Tanggung jawab: Wiring dependency use case + repository Notification (composition root).
 */

import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaNotificationRepository } from '@/infrastructure/database/repositories/PrismaNotificationRepository';
import { ListNotificationsUseCase } from '@/core/use-cases/notification/ListNotifications';
import { MarkAllNotificationsReadUseCase } from '@/core/use-cases/notification/MarkAllNotificationsRead';
import { MarkNotificationReadUseCase } from '@/core/use-cases/notification/MarkNotificationRead';

function notificationRepo() {
  return new PrismaNotificationRepository(prisma);
}

/** Resolver use case untuk daftar notifikasi. */
export function resolveListNotificationsUseCase() {
  return new ListNotificationsUseCase(notificationRepo());
}

/** Resolver use case untuk tandai semua notifikasi sebagai sudah dibaca. */
export function resolveMarkAllNotificationsReadUseCase() {
  return new MarkAllNotificationsReadUseCase(notificationRepo());
}

/** Resolver use case untuk tandai satu notifikasi sebagai sudah dibaca. */
export function resolveMarkNotificationReadUseCase() {
  return new MarkNotificationReadUseCase(notificationRepo());
}
