import { prisma } from '@/infrastructure/database/prisma/client';
import { AssignmentInAppNotifier } from '@/application/services/assignment-in-app-notifier';
import { AssignmentNotifier } from '@/application/services/assignment-notifier';
import { AssignmentPushNotifier } from '@/application/services/assignment-push-notifier';
import { FirebasePushNotificationSender } from '@/infrastructure/notifications/FirebasePushNotificationSender';
import { NullPushNotificationSender } from '@/infrastructure/notifications/NullPushNotificationSender';
import { PrismaNotificationPort } from '@/infrastructure/notifications/PrismaNotificationPort';

/** Firebase bila terpasang, atau pengirim kosong yang aman. */
export function resolvePushSender() {
  return process.env.FIREBASE_SERVICE_ACCOUNT
    ? new FirebasePushNotificationSender(prisma)
    : new NullPushNotificationSender();
}

/**
 * Notifier penugasan baru untuk route delegasi aktivitas dan RK Anggota.
 * Nama tetap demi kompatibilitas; kini juga mencatat notifikasi in-app.
 */
export function resolveAssignmentPushNotifier() {
  const sender = resolvePushSender();
  return new AssignmentNotifier(
    new AssignmentInAppNotifier(new PrismaNotificationPort(prisma)),
    new AssignmentPushNotifier(sender),
  );
}
