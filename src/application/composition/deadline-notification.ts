/**
 * Modul: Composition root notifikasi deadline.
 * Tanggung jawab: Merangkai ledger PostgreSQL dengan adapter push yang sesuai environment.
 */

import { DeadlineNotificationService } from '@/application/services/deadline-notification-service';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaDeadlineDeliveryStore } from '@/infrastructure/database/services/PrismaDeadlineDeliveryStore';
import { FirebasePushNotificationSender } from '@/infrastructure/notifications/FirebasePushNotificationSender';
import { NullPushNotificationSender } from '@/infrastructure/notifications/NullPushNotificationSender';

/** Membuat layanan per request agar konfigurasi environment tetap dievaluasi secara lazy. */
export function resolveDeadlineNotificationService(): DeadlineNotificationService {
  const sender = process.env.FIREBASE_SERVICE_ACCOUNT
    ? new FirebasePushNotificationSender(prisma)
    : new NullPushNotificationSender();
  return new DeadlineNotificationService(new PrismaDeadlineDeliveryStore(prisma), sender);
}
