/**
 * Modul: Use case: RejectAktivitasLampiran
 * Tanggung jawab: Operasi bisnis Reject Aktivitas Lampiran pada domain aktivitas-lampiran.
 */

import { IAktivitasLampiranRepository } from '@/core/repositories/IAktivitasLampiranRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: RejectAktivitasLampiranUseCase. */
export class RejectAktivitasLampiranUseCase {
  constructor(private repo: IAktivitasLampiranRepository) {}
  /** Menjalankan logika use case. */
  async execute(lampiranId: string, verifiedById: string, catatanRevisi: string) {
    try {
      const lampiran = await this.repo.findById(lampiranId);
      if (!lampiran) return err(domainErrorFromMessage('Lampiran tidak ditemukan'));
      const updated = await this.repo.save(lampiran.reject(verifiedById, catatanRevisi));
      return ok({ lampiran: updated });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}
