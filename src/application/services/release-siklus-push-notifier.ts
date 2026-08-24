import type { IPushNotificationSender } from '@/core/ports/IPushNotificationSender';

export interface IReleaseSiklusRecipientProvider {
  findReleaseRecipients(siklusId: string): Promise<{
    timId: string;
    pegawaiIds: string[];
  } | null>;
}

/** Builds the stable mobile event without coupling release use cases to FCM. */
export class ReleaseSiklusPushNotifier {
  constructor(
    private readonly sender: IPushNotificationSender,
    private readonly recipients: IReleaseSiklusRecipientProvider,
  ) {}

  async notifyReleased(siklusId: string) {
    const target = await this.recipients.findReleaseRecipients(siklusId);
    if (!target || target.pegawaiIds.length === 0) return { sent: 0, failed: 0 };

    return this.sender.sendToPegawaiIds({
      pegawaiIds: [...new Set(target.pegawaiIds)],
      notification: {
        title: 'Siklus penugasan dirilis',
        body: 'Siklus penugasan baru telah dirilis.',
      },
      data: {
        type: 'siklus.released',
        siklusId,
        timId: target.timId,
      },
    });
  }
}
