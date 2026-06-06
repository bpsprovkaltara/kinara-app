/**
 * Modul: Use case: SubmitAktivitasForReview
 * Tanggung jawab: Operasi bisnis Submit Aktivitas For Review pada domain aktivitas.
 */

import { IAktivitasRepository } from '@/core/repositories/IAktivitasRepository';
import { IAktivitasLampiranRepository } from '@/core/repositories/IAktivitasLampiranRepository';
import { IKategoriPekerjaanRepository } from '@/core/repositories/IKategoriPekerjaanRepository';

/** Use case: SubmitAktivitasForReviewUseCase. */
export class SubmitAktivitasForReviewUseCase {
  constructor(
    private aktivitasRepo: IAktivitasRepository,
    private lampiranRepo: IAktivitasLampiranRepository,
    private kategoriRepo: IKategoriPekerjaanRepository,
  ) {}

  /** Menjalankan logika use case. */
  async execute(aktivitasId: string) {
    try {
      const aktivitas = await this.aktivitasRepo.findById(aktivitasId);
      if (!aktivitas) return { success: false as const, error: 'Aktivitas tidak ditemukan' };
      if (!aktivitas.canSubmitForReview()) {
        return { success: false as const, error: 'Status aktivitas tidak dapat diajukan untuk review' };
      }

      let minLampiran = 1;
      if (aktivitas.kategoriPekerjaanId) {
        const kategori = await this.kategoriRepo.findById(aktivitas.kategoriPekerjaanId);
        if (kategori) minLampiran = kategori.minLampiran;
      }

      const lampiran = await this.lampiranRepo.findByAktivitasId(aktivitasId);
      const activeCount = lampiran.filter((l) => l.status !== 'REJECTED').length;
      if (activeCount < minLampiran) {
        return {
          success: false as const,
          error: `Minimal ${minLampiran} bukti dukung diperlukan sebelum submit review`,
        };
      }

      const updated = await this.aktivitasRepo.update(aktivitasId, {
        status: 'REVIEW',
        submittedForReviewAt: new Date(),
      });
      return { success: true as const, aktivitas: updated };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
