import { describe, expect, it, vi } from 'bun:test';
import type { INotificationPort } from '@/core/ports/INotificationPort';
import {
  AssignmentInAppNotifier,
  assignmentNotificationPayload,
} from '@/application/services/assignment-in-app-notifier';
import { AssignmentNotifier } from '@/application/services/assignment-notifier';

function port(overrides: Partial<INotificationPort> = {}): INotificationPort {
  return {
    notifyTimKetua: vi.fn(async () => undefined),
    notifyPegawaiById: vi.fn(async () => undefined),
    ...overrides,
  };
}

describe('AssignmentInAppNotifier', () => {
  it('mencatat delegasi aktivitas sekali per pegawai dengan tautan ke Tugas saya', async () => {
    const notifications = port();
    const summary = await new AssignmentInAppNotifier(notifications).notify([
      { rkAnggotaId: 'rk-1', aktivitasId: 'akt-1', pegawaiIds: ['p1', 'p1', 'p2'] },
    ]);

    expect(notifications.notifyPegawaiById).toHaveBeenCalledTimes(2);
    expect(notifications.notifyPegawaiById).toHaveBeenCalledWith('p1', {
      title: 'Penugasan baru',
      message: 'Ketua tim mendelegasikan aktivitas baru kepada Anda. Buka Tugas saya untuk melihatnya.',
      link: '/task',
    });
    expect(summary).toEqual({ targeted: 2, created: 2, failed: 0 });
  });

  it('penambahan ke RK Anggota tanpa aktivitas menautkan ke halaman RK Anggota', () => {
    expect(assignmentNotificationPayload({ rkAnggotaId: 'rk-1', pegawaiIds: ['p1'] })).toEqual({
      title: 'Penugasan baru',
      message: 'Anda ditambahkan ke RK Anggota baru.',
      link: '/rk-anggota',
    });
  });

  it('tetap melanjutkan ke penerima lain bila satu penerima gagal', async () => {
    const logError = vi.fn();
    const notifications = port({
      notifyPegawaiById: vi.fn(async (pegawaiId: string) => {
        if (pegawaiId === 'p1') throw new Error('db down');
      }),
    });
    const summary = await new AssignmentInAppNotifier(notifications, logError).notify([
      { rkAnggotaId: 'rk-1', aktivitasId: 'akt-1', pegawaiIds: ['p1', 'p2'] },
    ]);

    expect(summary).toEqual({ targeted: 2, created: 1, failed: 1 });
    expect(notifications.notifyPegawaiById).toHaveBeenLastCalledWith('p2', expect.anything());
    expect(logError).toHaveBeenCalledTimes(1);
  });
});

describe('AssignmentNotifier', () => {
  const assignments = [{ rkAnggotaId: 'rk-1', aktivitasId: 'akt-1', pegawaiIds: ['p1'] }];
  const pushSummary = { targeted: 1, sent: 1, failed: 0, removed: 0 };

  it('mencatat in-app sebelum push dan mengembalikan ringkasan push', async () => {
    const order: string[] = [];
    const inApp = { notify: vi.fn(async () => { order.push('in-app'); return { targeted: 1, created: 1, failed: 0 }; }) };
    const push = { notify: vi.fn(async () => { order.push('push'); return pushSummary; }) };

    expect(await new AssignmentNotifier(inApp, push).notify(assignments)).toEqual(pushSummary);
    expect(order).toEqual(['in-app', 'push']);
    expect(inApp.notify).toHaveBeenCalledWith(assignments);
    expect(push.notify).toHaveBeenCalledWith(assignments);
  });

  it('kegagalan in-app tidak menghalangi push, dan kegagalan push tidak melempar', async () => {
    const logError = vi.fn();
    const inApp = { notify: vi.fn(async () => { throw new Error('db down'); }) };
    const push = { notify: vi.fn(async () => pushSummary) };
    expect(await new AssignmentNotifier(inApp, push, logError).notify(assignments)).toEqual(pushSummary);

    const failingPush = { notify: vi.fn(async () => { throw new Error('fcm down'); }) };
    const okInApp = { notify: vi.fn(async () => ({ targeted: 1, created: 1, failed: 0 })) };
    expect(await new AssignmentNotifier(okInApp, failingPush, logError).notify(assignments)).toEqual({
      targeted: 0, sent: 0, failed: 0, removed: 0,
    });
    expect(logError).toHaveBeenCalledTimes(2);
  });
});
