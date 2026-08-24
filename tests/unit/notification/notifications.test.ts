/**
 * Unit test: Notification use cases
 *
 * Tiga use case diuji dalam satu file:
 *   1. ListNotificationsUseCase      — list + pagination + unreadCount
 *   2. MarkAllNotificationsReadUseCase — tandai semua baca
 *   3. MarkNotificationReadUseCase   — guard NOT_FOUND → AUTHORIZATION_ERROR → happy path
 */

import { describe, expect, it, vi } from 'vitest';
import { ListNotificationsUseCase } from '@/core/use-cases/notification/ListNotifications';
import { MarkAllNotificationsReadUseCase } from '@/core/use-cases/notification/MarkAllNotificationsRead';
import { MarkNotificationReadUseCase } from '@/core/use-cases/notification/MarkNotificationRead';
import type { INotificationRepository } from '@/core/repositories/INotificationRepository';
import { Notification } from '@/core/entities/Notification';

// ─── Factory entity Notification ─────────────────────────────────────────────

function makeNotification(overrides: Partial<{
  id: string;
  userId: string;
  isRead: boolean;
}> = {}): Notification {
  return new Notification({
    id: overrides.id ?? 'notif-1',
    userId: overrides.userId ?? 'user-1',
    title: 'Judul notifikasi',
    message: 'Pesan notifikasi',
    isRead: overrides.isRead ?? false,
    link: null,
    createdAt: new Date('2026-06-01T00:00:00Z'),
  });
}

// ─── 1. ListNotificationsUseCase ─────────────────────────────────────────────

describe('ListNotificationsUseCase', () => {
  it('happy path: mengembalikan data, total, dan unreadCount dengan benar', async () => {
    const notifList = [makeNotification({ id: 'notif-1' }), makeNotification({ id: 'notif-2' })];

    const repo = {
      findByUser: vi.fn(async () => notifList),
      countByUser: vi.fn(async () => 10),
      countUnread: vi.fn(async () => 3),
    } as unknown as INotificationRepository;

    const result = await new ListNotificationsUseCase(repo).execute({
      userId: 'user-1',
      skip: 0,
      take: 20,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.data).toHaveLength(2);
      expect(result.value.total).toBe(10);
      expect(result.value.unreadCount).toBe(3);
    }
  });

  it('meneruskan userId, skip, take ke findByUser dengan benar', async () => {
    const findByUser = vi.fn(async () => []);
    const repo = {
      findByUser,
      countByUser: vi.fn(async () => 0),
      countUnread: vi.fn(async () => 0),
    } as unknown as INotificationRepository;

    await new ListNotificationsUseCase(repo).execute({
      userId: 'user-abc',
      skip: 20,
      take: 10,
    });

    expect(findByUser).toHaveBeenCalledWith({ userId: 'user-abc', skip: 20, take: 10 });
  });

  it('meneruskan userId ke countByUser dan countUnread dengan benar', async () => {
    const countByUser = vi.fn(async () => 5);
    const countUnread = vi.fn(async () => 2);
    const repo = {
      findByUser: vi.fn(async () => []),
      countByUser,
      countUnread,
    } as unknown as INotificationRepository;

    await new ListNotificationsUseCase(repo).execute({ userId: 'user-xyz', skip: 0, take: 5 });

    expect(countByUser).toHaveBeenCalledWith('user-xyz');
    expect(countUnread).toHaveBeenCalledWith('user-xyz');
  });

  it('repo throw → APPLICATION_ERROR', async () => {
    const repo = {
      findByUser: vi.fn(async () => { throw new Error('DB down'); }),
      countByUser: vi.fn(async () => 0),
      countUnread: vi.fn(async () => 0),
    } as unknown as INotificationRepository;

    const result = await new ListNotificationsUseCase(repo).execute({ userId: 'u', skip: 0, take: 10 });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('APPLICATION_ERROR');
    }
  });
});

// ─── 2. MarkAllNotificationsReadUseCase ───────────────────────────────────────

describe('MarkAllNotificationsReadUseCase', () => {
  it('happy path: mengembalikan count = jumlah notifikasi yang ditandai baca', async () => {
    const repo = {
      markAllReadForUser: vi.fn(async () => 7),
    } as unknown as INotificationRepository;

    const result = await new MarkAllNotificationsReadUseCase(repo).execute({ userId: 'user-1' });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.count).toBe(7);
    }
    expect(repo.markAllReadForUser).toHaveBeenCalledWith('user-1');
  });

  it('count 0 juga dikembalikan sebagai sukses (tidak ada yang belum dibaca)', async () => {
    const repo = {
      markAllReadForUser: vi.fn(async () => 0),
    } as unknown as INotificationRepository;

    const result = await new MarkAllNotificationsReadUseCase(repo).execute({ userId: 'user-1' });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.count).toBe(0);
    }
  });

  it('repo throw → APPLICATION_ERROR', async () => {
    const repo = {
      markAllReadForUser: vi.fn(async () => { throw new Error('koneksi gagal'); }),
    } as unknown as INotificationRepository;

    const result = await new MarkAllNotificationsReadUseCase(repo).execute({ userId: 'user-1' });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('APPLICATION_ERROR');
    }
  });
});

// ─── 3. MarkNotificationReadUseCase ──────────────────────────────────────────

describe('MarkNotificationReadUseCase', () => {
  it('guard NOT_FOUND: findById return null → error NOT_FOUND, markRead tidak dipanggil', async () => {
    const markRead = vi.fn();
    const repo = {
      findById: vi.fn(async () => null),
      markRead,
    } as unknown as INotificationRepository;

    const result = await new MarkNotificationReadUseCase(repo).execute({
      id: 'notif-999',
      userId: 'user-1',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('NOT_FOUND');
    }
    expect(markRead).not.toHaveBeenCalled();
  });

  it('guard AUTHORIZATION_ERROR: notif.userId ≠ input.userId → error AUTHORIZATION_ERROR, markRead tidak dipanggil', async () => {
    // Notifikasi milik user lain
    const notif = makeNotification({ id: 'notif-1', userId: 'user-lain' });
    const markRead = vi.fn();
    const repo = {
      findById: vi.fn(async () => notif),
      markRead,
    } as unknown as INotificationRepository;

    const result = await new MarkNotificationReadUseCase(repo).execute({
      id: 'notif-1',
      userId: 'user-bukan-pemilik',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('AUTHORIZATION_ERROR');
    }
    expect(markRead).not.toHaveBeenCalled();
  });

  it('happy path: pemilik cocok → markRead dipanggil, result.ok = true', async () => {
    const notif = makeNotification({ id: 'notif-1', userId: 'user-1' });
    const updatedNotif = makeNotification({ id: 'notif-1', userId: 'user-1', isRead: true });

    const markRead = vi.fn(async () => updatedNotif);
    const repo = {
      findById: vi.fn(async () => notif),
      markRead,
    } as unknown as INotificationRepository;

    const result = await new MarkNotificationReadUseCase(repo).execute({
      id: 'notif-1',
      userId: 'user-1',
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toBe(updatedNotif);
    }
    expect(markRead).toHaveBeenCalledWith('notif-1');
  });

  it('urutan guard benar: cek NOT_FOUND lebih dulu sebelum AUTHORIZATION_ERROR', async () => {
    // Bila findById null, error harus NOT_FOUND meskipun userId tidak diketahui
    const markRead = vi.fn();
    const repo = {
      findById: vi.fn(async () => null),
      markRead,
    } as unknown as INotificationRepository;

    const result = await new MarkNotificationReadUseCase(repo).execute({
      id: 'notif-tidak-ada',
      userId: 'siapapun',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      // Harus NOT_FOUND, bukan AUTHORIZATION_ERROR
      expect(result.error.code).toBe('NOT_FOUND');
    }
  });

  it('repo throw saat markRead → APPLICATION_ERROR', async () => {
    const notif = makeNotification({ id: 'notif-1', userId: 'user-1' });
    const repo = {
      findById: vi.fn(async () => notif),
      markRead: vi.fn(async () => { throw new Error('write gagal'); }),
    } as unknown as INotificationRepository;

    const result = await new MarkNotificationReadUseCase(repo).execute({
      id: 'notif-1',
      userId: 'user-1',
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('APPLICATION_ERROR');
    }
  });
});
