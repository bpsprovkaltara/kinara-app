/**
 * Modul: Use case: RejectAktivitasLampiran
 * Tanggung jawab: Operasi bisnis Reject Aktivitas Lampiran pada domain aktivitas-lampiran.
 */

import { IAktivitasLampiranRepository } from '@/core/repositories/IAktivitasLampiranRepository';

/** Use case: RejectAktivitasLampiranUseCase. */
export class RejectAktivitasLampiranUseCase {
  constructor(private repo: IAktivitasLampiranRepository) {}
  /** Menjalankan logika use case. */
  async execute(lampiranId: string, verifiedById: string, catatanRevisi: string) {
    try {
      const lampiran = await this.repo.findById(lampiranId);
      if (!lampiran) return { success: false as const, error: 'Lampiran tidak ditemukan' };
      const updated = await this.repo.save(lampiran.reject(verifiedById, catatanRevisi));
      return { success: true as const, lampiran: updated };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
