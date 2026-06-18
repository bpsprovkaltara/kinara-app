/**
 * Modul: Use case: GetLaporanBulanan
 * Tanggung jawab: Ambil detail laporan bulanan berdasarkan ID.
 */

import { ILaporanBulananRepository } from '@/core/repositories/ILaporanBulananRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: GetLaporanBulananUseCase. */
export class GetLaporanBulananUseCase {
  constructor(private repo: ILaporanBulananRepository) {}

  /** Menjalankan logika use case. */
  async execute(id: string) {
    try {
      const laporan = await this.repo.findById(id);
      if (!laporan) return err(domainErrorFromMessage('Laporan tidak ditemukan'));
      return ok({ laporan });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Gagal memuat laporan'));
    }
  }
}
