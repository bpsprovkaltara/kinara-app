/**
 * Modul: Use case: DeleteLaporanBulanan
 * Tanggung jawab: Soft delete laporan bulanan berdasarkan ID.
 */

import { ILaporanBulananRepository } from '@/core/repositories/ILaporanBulananRepository';

/** Use case: DeleteLaporanBulananUseCase. */
export class DeleteLaporanBulananUseCase {
  constructor(private repo: ILaporanBulananRepository) {}

  /** Menjalankan logika use case. */
  async execute(id: string) {
    try {
      const laporan = await this.repo.findById(id);
      if (!laporan) return { success: false as const, error: 'Laporan tidak ditemukan' };

      await this.repo.softDelete(id);
      return { success: true as const };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Gagal menghapus laporan' };
    }
  }
}
