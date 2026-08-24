import { prisma } from '@/infrastructure/database/prisma/client';
import { AssignmentPushNotifier } from '@/application/services/assignment-push-notifier';
import { FirebasePushNotificationSender } from '@/infrastructure/notifications/FirebasePushNotificationSender';
import { NullPushNotificationSender } from '@/infrastructure/notifications/NullPushNotificationSender';

export function resolveAssignmentPushNotifier() {
  const sender = process.env.FIREBASE_SERVICE_ACCOUNT
    ? new FirebasePushNotificationSender(prisma)
    : new NullPushNotificationSender();
  return new AssignmentPushNotifier(sender);
}
