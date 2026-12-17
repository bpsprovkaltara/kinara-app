import { describe, expect, it, vi } from 'bun:test';
import {
  FirebasePushNotificationSender,
  parseFirebaseServiceAccount,
} from '@/infrastructure/notifications/FirebasePushNotificationSender';

type MulticastResponse = {
  responses: Array<{ success: boolean; error?: { code?: string } }>;
};

function createPrisma(tokens: Array<{ id: string; token: string; pegawaiId: string }>) {
  return {
    deviceToken: {
      findMany: vi.fn().mockResolvedValue(tokens),
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
  };
}

describe('FirebasePushNotificationSender', () => {
  it('mengirim 500 token dalam satu batch', async () => {
    const rows = Array.from({ length: 500 }, (_, index) => ({
      id: `id-${index}`,
      token: `token-${index}`,
      pegawaiId: 'pegawai-1',
    }));
    const prisma = createPrisma(rows);
    const sendEachForMulticast = vi.fn().mockResolvedValue({
      responses: rows.map(() => ({ success: true })),
    } satisfies MulticastResponse);
    const sender = new FirebasePushNotificationSender(prisma as never, { sendEachForMulticast });

    const summary = await sender.sendToPegawaiIds({
      pegawaiIds: ['pegawai-1'],
      notification: { title: 'Siklus dirilis', body: 'Ada tugas baru.' },
      data: { type: 'siklus.released', siklusId: 'siklus-1' },
    });

    expect(sendEachForMulticast).toHaveBeenCalledTimes(1);
    expect(sendEachForMulticast.mock.calls[0][0].tokens).toHaveLength(500);
    expect(summary).toEqual({ targeted: 500, sent: 500, failed: 0, removed: 0 });
    expect(summary).not.toHaveProperty('tokens');
    expect(summary).not.toHaveProperty('pegawaiIds');
  });

  it('memecah 501 token menjadi batch 500 dan 1', async () => {
    const rows = Array.from({ length: 501 }, (_, index) => ({
      id: `id-${index}`,
      token: `token-${index}`,
      pegawaiId: 'pegawai-1',
    }));
    const prisma = createPrisma(rows);
    const sendEachForMulticast = vi.fn().mockImplementation(async ({ tokens }) => ({
      responses: tokens.map(() => ({ success: true })),
    }));
    const sender = new FirebasePushNotificationSender(prisma as never, { sendEachForMulticast });

    await sender.sendToPegawaiIds({
      pegawaiIds: ['pegawai-1'],
      notification: { title: 'Deadline', body: 'Aktivitas jatuh tempo besok.' },
      data: { type: 'aktivitas.deadline', dueDate: '2026-07-20' },
    });

    expect(sendEachForMulticast).toHaveBeenCalledTimes(2);
    expect(sendEachForMulticast.mock.calls.map(([message]) => message.tokens.length)).toEqual([500, 1]);
  });

  it('hanya menghapus token invalid atau unregistered secara race-safe', async () => {
    const rows = [
      { id: 'id-invalid', token: 'invalid', pegawaiId: 'pegawai-1' },
      { id: 'id-unregistered', token: 'unregistered', pegawaiId: 'pegawai-1' },
      { id: 'id-rate-limit', token: 'rate-limit', pegawaiId: 'pegawai-1' },
      { id: 'id-network', token: 'network', pegawaiId: 'pegawai-1' },
    ];
    const prisma = createPrisma(rows);
    prisma.deviceToken.deleteMany.mockResolvedValue({ count: 2 });
    const sendEachForMulticast = vi.fn().mockResolvedValue({
      responses: [
        { success: false, error: { code: 'messaging/invalid-registration-token' } },
        { success: false, error: { code: 'messaging/registration-token-not-registered' } },
        { success: false, error: { code: 'messaging/message-rate-exceeded' } },
        { success: false, error: { code: 'app/network-error' } },
      ],
    } satisfies MulticastResponse);
    const sender = new FirebasePushNotificationSender(prisma as never, { sendEachForMulticast });

    const summary = await sender.sendToPegawaiIds({
      pegawaiIds: ['pegawai-1'],
      notification: { title: 'Tugas', body: 'Ada penugasan baru.' },
      data: { type: 'penugasan.created', rkAnggotaId: 'rk-1' },
    });

    expect(prisma.deviceToken.deleteMany).toHaveBeenCalledWith({
      where: {
        OR: [
          { id: 'id-invalid', token: 'invalid' },
          { id: 'id-unregistered', token: 'unregistered' },
        ],
      },
    });
    expect(summary).toEqual({ targeted: 4, sent: 0, failed: 4, removed: 2 });
  });

  it('tidak memanggil Firebase ketika tidak ada perangkat', async () => {
    const prisma = createPrisma([]);
    const sendEachForMulticast = vi.fn();
    const sender = new FirebasePushNotificationSender(prisma as never, { sendEachForMulticast });

    const summary = await sender.sendToPegawaiIds({
      pegawaiIds: ['pegawai-1'],
      notification: { title: 'Info', body: 'Tidak ada perangkat.' },
      data: { type: 'siklus.released' },
    });

    expect(sendEachForMulticast).not.toHaveBeenCalled();
    expect(summary).toEqual({ targeted: 0, sent: 0, failed: 0, removed: 0 });
  });
});

describe('parseFirebaseServiceAccount', () => {
  const validAccount = {
    project_id: 'kinara-test',
    client_email: 'firebase-admin@example.test',
    private_key: '-----BEGIN PRIVATE KEY-----\nredacted\n-----END PRIVATE KEY-----\n',
  };

  it('mendekode dan memvalidasi service account base64', () => {
    const encoded = Buffer.from(JSON.stringify(validAccount), 'utf8').toString('base64');
    expect(parseFirebaseServiceAccount(encoded)).toEqual(validAccount);
  });

  it.each([
    ['', 'tidak dikonfigurasi'],
    ['not-base64', 'tidak valid'],
    [Buffer.from('{}').toString('base64'), 'tidak valid'],
  ])('menolak konfigurasi rahasia yang invalid tanpa membocorkan isinya', (encoded, message) => {
    expect(() => parseFirebaseServiceAccount(encoded)).toThrow(message);
  });
});
