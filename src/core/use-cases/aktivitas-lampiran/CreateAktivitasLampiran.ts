/**
 * Modul: Use case: CreateAktivitasLampiran
 * Tanggung jawab: Operasi bisnis Create Aktivitas Lampiran pada domain aktivitas-lampiran.
 */

import { IAktivitasLampiranRepository, CreateLampiranDTO } from '@/core/repositories/IAktivitasLampiranRepository';

/** Use case: CreateAktivitasLampiranUseCase. */
export class CreateAktivitasLampiranUseCase {
  constructor(private repo: IAktivitasLampiranRepository) {}
  /** Menjalankan logika use case. */
  async execute(data: CreateLampiranDTO) {
    try {
      const lampiran = await this.repo.create(data);
      return { success: true as const, lampiran };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
