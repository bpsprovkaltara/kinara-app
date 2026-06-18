/**
 * Modul: Use case: ApproveAktivitasLampiran
 * Tanggung jawab: Operasi bisnis Approve Aktivitas Lampiran pada domain aktivitas-lampiran.
 */

import { IAktivitasLampiranRepository } from '@/core/repositories/IAktivitasLampiranRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: ApproveAktivitasLampiranUseCase. */
export class ApproveAktivitasLampiranUseCase {
  constructor(private repo: IAktivitasLampiranRepository) {}
  /** Menjalankan logika use case. */
  async execute(lampiranId: string, verifiedById: string) {
    try {
      const lampiran = await this.repo.findById(lampiranId);
      if (!lampiran) return err(domainErrorFromMessage('Lampiran tidak ditemukan'));
      const updated = await this.repo.save(lampiran.approve(verifiedById));
      return ok({ lampiran: updated });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}
