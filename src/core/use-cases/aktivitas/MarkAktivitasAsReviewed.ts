/**
 * Modul: Use case: MarkAktivitasAsReviewed
 * Tanggung jawab: Ketua tim menandai aktivitas sudah dilihat/direview
 *   tanpa langsung memberikan skor. Status REVIEW → REVIEWED.
 *   Saat siklus ditutup, aktivitas REVIEWED mendapat skor tertinggi (NILAI_95_100)
 *   karena ketua sudah sempat membuka dan memeriksa.
 */

import { IAktivitasRepository } from '@/core/repositories/IAktivitasRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: MarkAktivitasAsReviewedUseCase. */
export class MarkAktivitasAsReviewedUseCase {
  constructor(private aktivitasRepo: IAktivitasRepository) {}

  /** Menjalankan logika use case. */
  async execute(aktivitasId: string) {
    try {
      const aktivitas = await this.aktivitasRepo.findById(aktivitasId);
      if (!aktivitas) return err(domainErrorFromMessage('Aktivitas tidak ditemukan'));
      if (!aktivitas.canMarkReviewed()) {
        return err(domainErrorFromMessage('Aktivitas tidak dalam status REVIEW'));
      }

      const updated = await this.aktivitasRepo.update(aktivitasId, {
        status: 'REVIEWED',
        reviewedByKetuaAt: new Date(),
      });
      return ok({ aktivitas: updated });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}
