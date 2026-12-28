/**
 * Aturan kirim WhatsApp: pengganti push, batas umur, ID Menara, percobaan ulang, dan gangguan gateway.
 */
import { describe, expect, it, vi } from 'bun:test';
import type { WhatsappSendOutcome } from '@/core/ports/IWhatsappSender';
import type { ClaimedWhatsappMessage, IWhatsappMessageStore } from '@/core/repositories/IWhatsappMessageStore';
import { SendWhatsappMessagesUseCase } from '@/core/use-cases/whatsapp-message/SendWhatsappMessages';
import { WHATSAPP_EVENTS, whatsappReasonCode } from '@/core/services/whatsapp-message';
import { whatsappReasonLabel } from '@/shared/constants/whatsapp-message.constants';

const NOW = new Date('2026-12-28T04:00:00Z');
const HOUR = 60 * 60_000;
const message = (overrides: Partial<ClaimedWhatsappMessage> = {}): ClaimedWhatsappMessage => ({
  id: 'w1', event: 'PENUGASAN_BARU', menaraPegawaiId: 'm-1', hasDeviceToken: false, attemptCount: 1, createdAt: NOW, ...overrides,
});
const accepted: WhatsappSendOutcome = { kind: 'ACCEPTED', notificationId: 'n1', status: 'ACCEPTED', reason: null };

async function run(batches: ClaimedWhatsappMessage[][], outcome: WhatsappSendOutcome = accepted, pushEnabled = true) {
  const saved: Record<string, unknown> = {};
  const claimDue = vi.fn(async () => batches.shift() ?? []);
  const store = { claimDue, saveOutcome: async (id: string, value: unknown) => { saved[id] = value; } } as unknown as IWhatsappMessageStore;
  const send = vi.fn(async (messages: unknown[]) => messages.map(() => outcome));
  const summary = await new SendWhatsappMessagesUseCase({ send }, store, pushEnabled, () => NOW).execute();
  return { saved, send, claimDue, summary };
}

describe('SendWhatsappMessagesUseCase', () => {
  it('tanpa konfigurasi tidak menyentuh antrean', async () => {
    const claimDue = vi.fn();
    expect(await new SendWhatsappMessagesUseCase(null, { claimDue } as never, true).execute()).toBeNull();
    expect(claimDue).not.toHaveBeenCalled();
  });

  it('penerima push dilewati, kecuali untuk peristiwa yang tidak punya push', async () => {
    const { saved, send } = await run([[
      message({ id: 'push', hasDeviceToken: true, createdAt: new Date(NOW.getTime() - 20 * 60_000) }),
      // Push mungkin masih berjalan dan menemukan token mati.
      message({ id: 'baru', hasDeviceToken: true }),
      message({ id: 'kembali', hasDeviceToken: true, event: 'AKTIVITAS_DIKEMBALIKAN' }),
    ]]);
    expect(saved.push).toEqual({ status: 'SKIPPED', reason: null });
    expect(saved).not.toHaveProperty('baru');
    expect(saved.kembali).toEqual({ status: 'ACCEPTED', reason: null, notificationId: 'n1' });
    expect(send.mock.calls[0][0]).toEqual([{
      menaraPegawaiId: 'm-1',
      text: WHATSAPP_EVENTS.AKTIVITAS_DIKEMBALIKAN.text,
      topic: 'Review Aktivitas',
      idempotencyKey: 'kinara:whatsapp:kembali:aktivitas_dikembalikan',
    }]);
  });

  it('token perangkat tidak berarti bila Firebase mati di server', async () => {
    const { saved } = await run([[message({ hasDeviceToken: true })]], accepted, false);
    expect(saved.w1).toMatchObject({ status: 'ACCEPTED' });
  });

  it('pegawai tanpa ID Menara tercatat gagal; pesan basi tidak dikirim', async () => {
    const { saved, send } = await run([[
      message({ id: 'tanpa', menaraPegawaiId: null }),
      message({ id: 'basi', event: 'TENGGAT_BESOK', createdAt: new Date(NOW.getTime() - 13 * HOUR) }),
    ]]);
    expect(saved).toEqual({
      tanpa: { status: 'FAILED', reason: 'missing_menara_id' },
      basi: { status: 'EXPIRED', reason: 'sla_expired' },
    });
    expect(send).not.toHaveBeenCalled();
  });

  it('RETRY menunggu putaran berikutnya sampai percobaan habis; REJECTED langsung gagal', async () => {
    const retry: WhatsappSendOutcome = { kind: 'RETRY', reason: 'gateway_unreachable' };
    const { saved } = await run([[message({ id: 'awal' }), message({ id: 'akhir', attemptCount: 8 })]], retry);
    expect(saved).toEqual({
      awal: { status: 'PENDING', reason: 'gateway_unreachable' },
      akhir: { status: 'FAILED', reason: 'gateway_unreachable' },
    });
    expect((await run([[message()]], { kind: 'REJECTED', reason: 'recipient_missing_phone' })).saved.w1)
      .toEqual({ status: 'FAILED', reason: 'recipient_missing_phone' });
  });

  it('satu hasil yang gagal disimpan tidak menghentikan pesan lain', async () => {
    const saved: string[] = [];
    const store = {
      claimDue: async () => [message({ id: 'rusak' }), message({ id: 'baik' })],
      saveOutcome: async (id: string) => { if (id === 'rusak') throw new Error('koneksi putus'); saved.push(id); },
    } as unknown as IWhatsappMessageStore;
    const useCase = new SendWhatsappMessagesUseCase({ send: async (messages) => messages.map(() => accepted) }, store, true, () => NOW);
    expect(await useCase.execute()).toEqual({ claimed: 2, accepted: 2, unsaved: 1 });
    expect(saved).toEqual(['baik']);
  });

  it('batch penuh dilanjutkan, kecuali saat gateway terganggu', async () => {
    const full = () => Array.from({ length: 100 }, (_, i) => message({ id: `w${i}` }));
    const lanjut = await run([full(), [message()]]);
    expect(lanjut.summary).toEqual({ claimed: 101, accepted: 101, unsaved: 0 });
    const berhenti = await run([full(), [message()]], { kind: 'RETRY', reason: 'gateway_unreachable' });
    expect(berhenti.claimDue).toHaveBeenCalledTimes(1);
  });
});

it('alasan bebas tidak disimpan, dan setiap status punya penjelasan', () => {
  expect(whatsappReasonCode('unknown_user')).toBe('unknown_user');
  expect(whatsappReasonCode('gagal ke 6281234567890')).toBe('unknown_error');
  expect(whatsappReasonCode(undefined)).toBe('unknown_error');
  expect(whatsappReasonLabel('ACCEPTED', null)).toContain('Belum ada kabar');
  expect(whatsappReasonLabel('FAILED', 'kode_baru')).toBe('Galat lain (kode_baru)');
  expect(whatsappReasonLabel('EXPIRED', null)).toContain('batas waktu');
  expect(whatsappReasonLabel('FAILED', null)).toBe('Alasan tidak diketahui');
});
