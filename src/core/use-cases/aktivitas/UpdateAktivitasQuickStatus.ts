/** Status yang dapat dipilih melalui quick status mobile. */
export type AktivitasQuickStatus = 'TODO' | 'IN_PROGRESS' | 'BLOCKED';

export type AktivitasQuickStatusResult = {
  id: string;
  status: AktivitasQuickStatus;
};

/** Port khusus agar compare-and-set status tetap atomik di database. */
export interface IAktivitasQuickStatusPort {
  findStatus(id: string): Promise<string | null>;
  updateStatusIfCurrent(
    id: string,
    expectedStatus: string,
    targetStatus: AktivitasQuickStatus,
  ): Promise<AktivitasQuickStatusResult | null>;
}

import { ConflictError, NotFoundError, unexpectedDomainError } from '@/core/errors/domain-error';
import { err, ok } from '@/shared-kernel/result';

const PROTECTED_STATUSES = new Set(['REVIEW', 'REVIEWED', 'DONE']);

export class UpdateAktivitasQuickStatusUseCase {
  constructor(private readonly port: IAktivitasQuickStatusPort) {}

  async execute(input: { id: string; status: AktivitasQuickStatus }) {
    try {
      const currentStatus = await this.port.findStatus(input.id);
      if (!currentStatus) return err(new NotFoundError('Aktivitas not found'));

      if (currentStatus === input.status) {
        return ok({ data: { id: input.id, status: input.status } });
      }

      if (PROTECTED_STATUSES.has(currentStatus)) {
        return err(new ConflictError(`Status ${currentStatus} tidak dapat diubah melalui quick status`));
      }

      if (currentStatus === 'REVISI' && input.status === 'TODO') {
        return err(new ConflictError('Status REVISI hanya dapat diubah ke IN_PROGRESS atau BLOCKED'));
      }

      const updated = await this.port.updateStatusIfCurrent(
        input.id,
        currentStatus,
        input.status,
      );
      if (!updated) {
        return err(new ConflictError('Status aktivitas berubah; muat ulang data terbaru'));
      }

      return ok({ data: updated });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to update aktivitas status'));
    }
  }
}
