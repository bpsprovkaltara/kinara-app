/**
 * Modul: Notifier penugasan baru (in-app + push)
 * Tanggung jawab: Satu pintu untuk semua jalur penugasan baru. Notifikasi in-app
 * dicatat lebih dulu supaya sudah ada saat push tiba; kegagalan satu kanal tidak
 * menghentikan kanal lain.
 */

import type { PushNotificationSummary } from '@/core/ports/IPushNotificationSender';
import type { NewAssignmentMetadata } from '@/core/use-cases/aktivitas/BulkCreateAktivitas';
import type { AssignmentInAppNotifier } from './assignment-in-app-notifier';
import type { AssignmentPushNotifier } from './assignment-push-notifier';

const EMPTY_PUSH_SUMMARY: PushNotificationSummary = { targeted: 0, sent: 0, failed: 0, removed: 0 };

export class AssignmentNotifier {
  constructor(
    private readonly inApp: Pick<AssignmentInAppNotifier, 'notify'>,
    private readonly push: Pick<AssignmentPushNotifier, 'notify'>,
    private readonly logError: (message: string, error: unknown) => void = (message, error) =>
      console.error(message, error),
  ) {}

  /** Mengembalikan ringkasan push, sama seperti AssignmentPushNotifier sebelumnya. */
  async notify(assignments: NewAssignmentMetadata[]): Promise<PushNotificationSummary> {
    try {
      await this.inApp.notify(assignments);
    } catch (error) {
      this.logError('AssignmentNotifier in-app error:', error);
    }
    try {
      return await this.push.notify(assignments);
    } catch (error) {
      this.logError('AssignmentNotifier push error:', error);
      return EMPTY_PUSH_SUMMARY;
    }
  }
}
