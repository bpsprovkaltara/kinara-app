import { describe, expect, it, vi } from 'bun:test';
import type { IPushNotificationSender } from '@/core/ports/IPushNotificationSender';
import { AssignmentPushNotifier } from '@/application/services/assignment-push-notifier';

describe('AssignmentPushNotifier', () => {
  it('sends an RK assignment only to distinct newly-added members', async () => {
    const sender: IPushNotificationSender = {
      sendToPegawaiIds: vi.fn(async () => ({ targeted: 2, sent: 2, failed: 0, removed: 0 })),
    };

    await new AssignmentPushNotifier(sender).notify([
      { rkAnggotaId: 'rk-1', pegawaiIds: ['pegawai-1', 'pegawai-1', 'pegawai-2'] },
    ]);

    expect(sender.sendToPegawaiIds).toHaveBeenCalledWith({
      pegawaiIds: ['pegawai-1', 'pegawai-2'],
      notification: {
        title: 'Penugasan baru',
        body: 'Anda menerima penugasan baru.',
      },
      data: { type: 'penugasan.created', rkAnggotaId: 'rk-1' },
    });
  });

  it('includes aktivitasId for a newly-created bulk activity', async () => {
    const sender: IPushNotificationSender = {
      sendToPegawaiIds: vi.fn(async () => ({ targeted: 1, sent: 1, failed: 0, removed: 0 })),
    };

    await new AssignmentPushNotifier(sender).notify([
      { rkAnggotaId: 'rk-1', aktivitasId: 'aktivitas-1', pegawaiIds: ['pegawai-1'] },
    ]);

    expect(sender.sendToPegawaiIds).toHaveBeenCalledWith(expect.objectContaining({
      data: {
        type: 'penugasan.created',
        rkAnggotaId: 'rk-1',
        aktivitasId: 'aktivitas-1',
      },
    }));
  });

  it('does not invoke the sender for idempotent retries without new recipients', async () => {
    const sender: IPushNotificationSender = { sendToPegawaiIds: vi.fn() };

    await new AssignmentPushNotifier(sender).notify([]);
    await new AssignmentPushNotifier(sender).notify([
      { rkAnggotaId: 'rk-1', pegawaiIds: [] },
    ]);

    expect(sender.sendToPegawaiIds).not.toHaveBeenCalled();
  });
});
