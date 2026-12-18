import { describe, expect, it, vi } from 'bun:test';
import type { IPushNotificationSender } from '@/core/ports/IPushNotificationSender';
import { ReleaseSiklusPushNotifier } from '@/application/services/release-siklus-push-notifier';

describe('ReleaseSiklusPushNotifier', () => {
  it('sends one release event to distinct activity owners', async () => {
    const sender: IPushNotificationSender = {
      sendToPegawaiIds: vi.fn(async () => ({ targeted: 2, sent: 2, failed: 0, removed: 0 })),
    };
    const recipients = {
      findReleaseRecipients: vi.fn(async () => ({
        timId: 'tim-1',
        pegawaiIds: ['pegawai-1', 'pegawai-2'],
      })),
    };
    const notifier = new ReleaseSiklusPushNotifier(sender, recipients);

    await notifier.notifyReleased('siklus-1');

    expect(sender.sendToPegawaiIds).toHaveBeenCalledWith({
      pegawaiIds: ['pegawai-1', 'pegawai-2'],
      notification: {
        title: 'Siklus penugasan dirilis',
        body: 'Siklus penugasan baru telah dirilis.',
      },
      data: { type: 'siklus.released', siklusId: 'siklus-1', timId: 'tim-1' },
    });
  });

  it('does not call the sender when no activity owner exists', async () => {
    const sender: IPushNotificationSender = { sendToPegawaiIds: vi.fn() };
    const recipients = {
      findReleaseRecipients: vi.fn(async () => ({ timId: 'tim-1', pegawaiIds: [] })),
    };

    await new ReleaseSiklusPushNotifier(sender, recipients).notifyReleased('siklus-1');

    expect(sender.sendToPegawaiIds).not.toHaveBeenCalled();
  });
});
