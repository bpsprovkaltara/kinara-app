/**
 * Modul: Use case: CloseSiklusPenugasan
 * Tanggung jawab: Operasi bisnis Close Siklus Penugasan pada domain siklus-penugasan.
 */

import { ISiklusPenugasanRepository } from '@/core/repositories/ISiklusPenugasanRepository';
import { IAktivitasRepository } from '@/core/repositories/IAktivitasRepository';

/** Use case: CloseSiklusPenugasanUseCase. */
export class CloseSiklusPenugasanUseCase {
  constructor(
    private siklusRepo: ISiklusPenugasanRepository,
    private aktivitasRepo: IAktivitasRepository,
  ) {}

  /** Menjalankan logika use case. */
  async execute(siklusId: string, catatanPenutupan?: string) {
    try {
      if (this.siklusRepo.closeWithCarryOver) {
        const result = await this.siklusRepo.closeWithCarryOver(
          siklusId,
          catatanPenutupan,
        );
        return {
          success: true as const,
          siklus: result.siklus,
          carryOverCount: result.carryOverCount,
          incompleteCount: result.incompleteCount,
        };
      }

      const siklus = await this.siklusRepo.findById(siklusId);
      if (!siklus) return { success: false as const, error: 'Siklus tidak ditemukan' };

      const closed = siklus.close(catatanPenutupan);
      const saved = await this.siklusRepo.save(closed);

      const incomplete = await this.aktivitasRepo.findIncompleteBySiklus(siklusId);
      let carryOverCount = 0;
      if (incomplete.length > 0) {
        const next = await this.siklusRepo.findNextSiklus(
          siklus.timId,
          siklus.jenis,
          siklus.endDate,
        );
        if (next) {
          carryOverCount = await this.aktivitasRepo.carryOverToSiklus(
            incomplete.map((a) => a.id),
            next.id,
          );
        }
      }

      return {
        success: true as const,
        siklus: saved,
        carryOverCount,
        incompleteCount: incomplete.length,
      };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
