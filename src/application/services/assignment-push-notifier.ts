import type {
  IPushNotificationSender,
  PushNotificationSummary,
} from '@/core/ports/IPushNotificationSender';
import type { NewAssignmentMetadata } from '@/core/use-cases/aktivitas/BulkCreateAktivitas';

const EMPTY_SUMMARY: PushNotificationSummary = {
  targeted: 0,
  sent: 0,
  failed: 0,
  removed: 0,
};

/** Sends only metadata produced by a committed create/add operation. */
export class AssignmentPushNotifier {
  constructor(private readonly sender: IPushNotificationSender) {}

  async notify(assignments: NewAssignmentMetadata[]): Promise<PushNotificationSummary> {
    let summary = EMPTY_SUMMARY;
    for (const assignment of assignments) {
      const pegawaiIds = [...new Set(assignment.pegawaiIds)];
      if (pegawaiIds.length === 0) continue;

      const result = await this.sender.sendToPegawaiIds({
        pegawaiIds,
        notification: {
          title: 'Penugasan baru',
          body: 'Anda menerima penugasan baru.',
        },
        data: {
          type: 'penugasan.created',
          rkAnggotaId: assignment.rkAnggotaId,
          ...(assignment.aktivitasId ? { aktivitasId: assignment.aktivitasId } : {}),
        },
      });
      summary = {
        targeted: summary.targeted + result.targeted,
        sent: summary.sent + result.sent,
        failed: summary.failed + result.failed,
        removed: summary.removed + result.removed,
      };
    }
    return summary;
  }
}
