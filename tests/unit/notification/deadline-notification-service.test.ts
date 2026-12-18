import { describe, expect, it, vi } from 'bun:test';
import type { IPushNotificationSender } from '@/core/ports/IPushNotificationSender';
import {
  DeadlineNotificationService,
  type DeadlineDeliveryStore,
} from '@/application/services/deadline-notification-service';

describe('DeadlineNotificationService', () => {
  it('mengirim satu digest dan menandai delivery terkirim', async () => {
    const store: DeadlineDeliveryStore = {
      claimDueDeliveries: vi.fn().mockResolvedValue([{
        id: 'delivery-1',
        pegawaiId: 'pegawai-1',
        dueDate: '2026-07-20',
        aktivitasIds: ['aktivitas-1', 'aktivitas-2'],
      }]),
      markSent: vi.fn().mockResolvedValue(undefined),
      markFailed: vi.fn().mockResolvedValue(undefined),
    };
    const sender: IPushNotificationSender = {
      sendToPegawaiIds: vi.fn().mockResolvedValue({ targeted: 1, sent: 1, failed: 0, removed: 0 }),
    };

    const result = await new DeadlineNotificationService(store, sender).run(
      new Date('2026-07-19T00:05:00.000Z'),
    );

    expect(sender.sendToPegawaiIds).toHaveBeenCalledWith({
      pegawaiIds: ['pegawai-1'],
      notification: {
        title: 'Deadline aktivitas besok',
        body: '2 aktivitas perlu diselesaikan sebelum 20 Juli 2026.',
      },
      data: { type: 'aktivitas.deadline', dueDate: '2026-07-20' },
    });
    expect(store.markSent).toHaveBeenCalledWith('delivery-1', expect.any(Date));
    expect(result).toEqual({ claimed: 1, sent: 1, failed: 0 });
  });

  it('menyertakan aktivitasId untuk digest dengan satu aktivitas', async () => {
    const store: DeadlineDeliveryStore = {
      claimDueDeliveries: vi.fn().mockResolvedValue([{
        id: 'delivery-1',
        pegawaiId: 'pegawai-1',
        dueDate: '2026-07-20',
        aktivitasIds: ['aktivitas-1'],
      }]),
      markSent: vi.fn().mockResolvedValue(undefined),
      markFailed: vi.fn().mockResolvedValue(undefined),
    };
    const sender: IPushNotificationSender = {
      sendToPegawaiIds: vi.fn().mockResolvedValue({ targeted: 1, sent: 1, failed: 0, removed: 0 }),
    };

    await new DeadlineNotificationService(store, sender).run(new Date());

    expect(sender.sendToPegawaiIds).toHaveBeenCalledWith(expect.objectContaining({
      data: {
        type: 'aktivitas.deadline',
        dueDate: '2026-07-20',
        aktivitasId: 'aktivitas-1',
      },
    }));
  });

  it('menandai gagal dengan kode generik dan melanjutkan delivery berikutnya', async () => {
    const store: DeadlineDeliveryStore = {
      claimDueDeliveries: vi.fn().mockResolvedValue([
        { id: 'delivery-1', pegawaiId: 'pegawai-1', dueDate: '2026-07-20', aktivitasIds: ['a-1'] },
        { id: 'delivery-2', pegawaiId: 'pegawai-2', dueDate: '2026-07-20', aktivitasIds: ['a-2'] },
      ]),
      markSent: vi.fn().mockResolvedValue(undefined),
      markFailed: vi.fn().mockResolvedValue(undefined),
    };
    const sender: IPushNotificationSender = {
      sendToPegawaiIds: vi.fn()
        .mockRejectedValueOnce(new Error('credential rahasia'))
        .mockResolvedValueOnce({ targeted: 1, sent: 1, failed: 0, removed: 0 }),
    };

    const result = await new DeadlineNotificationService(store, sender).run(new Date());

    expect(store.markFailed).toHaveBeenCalledWith('delivery-1', 'PUSH_SEND_ERROR');
    expect(store.markSent).toHaveBeenCalledWith('delivery-2', expect.any(Date));
    expect(result).toEqual({ claimed: 2, sent: 1, failed: 1 });
  });
});
