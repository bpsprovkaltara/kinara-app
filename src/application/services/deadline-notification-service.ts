/**
 * Modul: Layanan digest deadline aktivitas.
 * Tanggung jawab: Memisahkan fase klaim ledger dari pengiriman push agar lock DB cepat dilepas.
 */

import type { IPushNotificationSender } from '@/core/ports/IPushNotificationSender';

export type ClaimedDeadlineDelivery = {
  id: string;
  pegawaiId: string;
  dueDate: string;
  aktivitasIds: string[];
};

export interface DeadlineDeliveryStore {
  claimDueDeliveries(now: Date): Promise<ClaimedDeadlineDelivery[]>;
  markSent(id: string, sentAt: Date): Promise<void>;
  markFailed(id: string, errorCode: string): Promise<void>;
}

export type DeadlineNotificationRunSummary = {
  claimed: number;
  sent: number;
  failed: number;
};

function formatDueDate(dueDate: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${dueDate}T00:00:00.000Z`));
}

/** Mengirim klaim secara serial agar status ledger tiap pegawai selalu deterministik. */
export class DeadlineNotificationService {
  constructor(
    private readonly store: DeadlineDeliveryStore,
    private readonly sender: IPushNotificationSender,
  ) {}

  claim(now = new Date()): Promise<ClaimedDeadlineDelivery[]> {
    return this.store.claimDueDeliveries(now);
  }

  async deliver(claims: ClaimedDeadlineDelivery[]): Promise<DeadlineNotificationRunSummary> {
    const summary = { claimed: claims.length, sent: 0, failed: 0 };

    for (const claim of claims) {
      const count = claim.aktivitasIds.length;
      const data: Record<string, string> = {
        type: 'aktivitas.deadline',
        dueDate: claim.dueDate,
      };
      if (count === 1) data.aktivitasId = claim.aktivitasIds[0];

      try {
        await this.sender.sendToPegawaiIds({
          pegawaiIds: [claim.pegawaiId],
          notification: {
            title: 'Deadline aktivitas besok',
            body: `${count} aktivitas perlu diselesaikan sebelum ${formatDueDate(claim.dueDate)}.`,
          },
          data,
        });
        await this.store.markSent(claim.id, new Date());
        summary.sent += 1;
      } catch {
        // Pesan exception provider tidak disimpan karena dapat memuat detail credential/infrastruktur.
        await this.store.markFailed(claim.id, 'PUSH_SEND_ERROR');
        summary.failed += 1;
      }
    }

    return summary;
  }

  async run(now = new Date()): Promise<DeadlineNotificationRunSummary> {
    return this.deliver(await this.claim(now));
  }
}
