/**
 * Modul: Use case: ListAktivitasLampiran
 * Tanggung jawab: Operasi bisnis List Aktivitas Lampiran pada domain aktivitas-lampiran.
 */

import { IAktivitasLampiranRepository } from '@/core/repositories/IAktivitasLampiranRepository';

/** Use case: ListAktivitasLampiranUseCase. */
export class ListAktivitasLampiranUseCase {
  constructor(private repo: IAktivitasLampiranRepository) {}
  /** Menjalankan logika use case. */
  async execute(aktivitasId: string) {
    try {
      const data = await this.repo.findByAktivitasId(aktivitasId);
      return { success: true as const, data };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
