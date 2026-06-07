/**
 * Modul: Use case: GetLaporanBulanan
 * Tanggung jawab: Ambil detail laporan bulanan berdasarkan ID.
 */

import { ILaporanBulananRepository } from '@/core/repositories/ILaporanBulananRepository';

/** Use case: GetLaporanBulananUseCase. */
export class GetLaporanBulananUseCase {
  constructor(private repo: ILaporanBulananRepository) {}

  /** Menjalankan logika use case. */
  async execute(id: string) {
    try {
      const laporan = await this.repo.findById(id);
      if (!laporan) return { success: false as const, error: 'Laporan tidak ditemukan' };
      return { success: true as const, laporan };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Gagal memuat laporan' };
    }
  }
}
