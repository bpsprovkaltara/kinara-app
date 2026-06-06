/**
 * Modul: Use case: MarkAktivitasAsReviewed
 * Tanggung jawab: Ketua tim menandai aktivitas sudah dilihat/direview
 *   tanpa langsung memberikan skor. Status REVIEW → REVIEWED.
 *   Saat siklus ditutup, aktivitas REVIEWED mendapat skor tertinggi (NILAI_95_100)
 *   karena ketua sudah sempat membuka dan memeriksa.
 */

import { IAktivitasRepository } from '@/core/repositories/IAktivitasRepository';

/** Use case: MarkAktivitasAsReviewedUseCase. */
export class MarkAktivitasAsReviewedUseCase {
  constructor(private aktivitasRepo: IAktivitasRepository) {}

  /** Menjalankan logika use case. */
  async execute(aktivitasId: string) {
    try {
      const aktivitas = await this.aktivitasRepo.findById(aktivitasId);
      if (!aktivitas) return { success: false as const, error: 'Aktivitas tidak ditemukan' };
      if (!aktivitas.canMarkReviewed()) {
        return { success: false as const, error: 'Aktivitas tidak dalam status REVIEW' };
      }

      const updated = await this.aktivitasRepo.update(aktivitasId, {
        status: 'REVIEWED',
        reviewedByKetuaAt: new Date(),
      });
      return { success: true as const, aktivitas: updated };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
