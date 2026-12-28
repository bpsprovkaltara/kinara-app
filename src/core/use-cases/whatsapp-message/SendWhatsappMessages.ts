/**
 * Modul: Use case: SendWhatsappMessages
 * Tanggung jawab: Mengirim pesan WhatsApp yang jatuh tempo, setelah aksi pengguna dan oleh cron.
 */

import type { IWhatsappSender, WhatsappSendOutcome } from '@/core/ports/IWhatsappSender';
import type { ClaimedWhatsappMessage, IWhatsappMessageStore } from '@/core/repositories/IWhatsappMessageStore';
import {
  WHATSAPP_EVENTS,
  WHATSAPP_MAX_ATTEMPTS,
  WHATSAPP_PUSH_GRACE_MS,
  type WhatsappMessageStatus,
} from '@/core/services/whatsapp-message';

/** Batas satu permintaan batch new-reminder. */
const BATCH_SIZE = 100;
/** Batas per panggilan supaya cron tetap singkat; sisanya diambil putaran berikutnya. */
const MAX_BATCHES = 5;

export class SendWhatsappMessagesUseCase {
  constructor(
    /** `null` bila new-reminder belum dikonfigurasi. */
    private readonly sender: IWhatsappSender | null,
    private readonly store: IWhatsappMessageStore,
    private readonly pushEnabled: boolean,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async execute(): Promise<{ claimed: number; accepted: number; unsaved: number } | null> {
    if (!this.sender) return null;
    const summary = { claimed: 0, accepted: 0, unsaved: 0 };
    // Satu hasil yang gagal disimpan tidak menghentikan yang lain; barisnya tetap PENDING dan
    // diulang dengan kunci yang sama.
    const save = async (...outcome: Parameters<IWhatsappMessageStore['saveOutcome']>) => {
      try {
        await this.store.saveOutcome(...outcome);
      } catch {
        summary.unsaved += 1;
      }
    };
    for (let batch = 0; batch < MAX_BATCHES; batch += 1) {
      const now = this.now();
      const claimed = await this.store.claimDue(now, BATCH_SIZE);
      summary.claimed += claimed.length;

      const outgoing: Array<ClaimedWhatsappMessage & { menaraPegawaiId: string }> = [];
      for (const message of claimed) {
        const { menaraPegawaiId } = message;
        const { hasPush, maxAgeMs } = WHATSAPP_EVENTS[message.event];
        const ageMs = now.getTime() - message.createdAt.getTime();
        if (hasPush && this.pushEnabled && message.hasDeviceToken) {
          // Yang masih baru tetap PENDING sampai percobaan berikutnya.
          if (ageMs >= WHATSAPP_PUSH_GRACE_MS) await save(message.id, { status: 'SKIPPED', reason: null });
        } else if (ageMs > maxAgeMs) {
          await save(message.id, { status: 'EXPIRED', reason: 'sla_expired' });
        } else if (!menaraPegawaiId) {
          await save(message.id, { status: 'FAILED', reason: 'missing_menara_id' });
        } else {
          outgoing.push({ ...message, menaraPegawaiId });
        }
      }

      const outcomes = outgoing.length === 0 ? [] : await this.sender.send(outgoing.map((message) => ({
        menaraPegawaiId: message.menaraPegawaiId,
        text: WHATSAPP_EVENTS[message.event].text,
        topic: WHATSAPP_EVENTS[message.event].topic,
        // ID baris tetap untuk satu peristiwa: percobaan ulang tidak mengirim dua kali.
        idempotencyKey: `kinara:whatsapp:${message.id}:${message.event.toLowerCase()}`,
      })));
      for (const [index, outcome] of outcomes.entries()) {
        if (outcome.kind === 'ACCEPTED') summary.accepted += 1;
        await save(outgoing[index].id, {
          status: nextStatus(outcome, outgoing[index].attemptCount),
          reason: outcome.reason,
          ...(outcome.kind === 'ACCEPTED' ? { notificationId: outcome.notificationId } : {}),
        });
      }

      // Semua harus dicoba lagi berarti new-reminder terganggu: jangan habiskan percobaan pesan lain.
      const gatewayDown = outcomes.length > 0 && outcomes.every((outcome) => outcome.kind === 'RETRY');
      if (claimed.length < BATCH_SIZE || gatewayDown) break;
    }
    return summary;
  }
}

function nextStatus(outcome: WhatsappSendOutcome, attemptCount: number): WhatsappMessageStatus {
  if (outcome.kind === 'ACCEPTED') return outcome.status;
  return outcome.kind === 'REJECTED' || attemptCount >= WHATSAPP_MAX_ATTEMPTS ? 'FAILED' : 'PENDING';
}
