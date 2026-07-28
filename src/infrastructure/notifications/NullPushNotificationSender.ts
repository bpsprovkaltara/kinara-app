import type {
  IPushNotificationSender,
  SendPushNotificationInput,
} from '@/core/ports/IPushNotificationSender';

/** Safe fallback until a configured Firebase transport is installed. */
export class NullPushNotificationSender implements IPushNotificationSender {
  async sendToPegawaiIds(_message: SendPushNotificationInput) {
    return { targeted: 0, sent: 0, failed: 0, removed: 0 };
  }
}
