/**
 * Modul: Use case: ListLaporanBulanan
 * Tanggung jawab: Daftar laporan bulanan dengan filter dan paginasi.
 */

import { ILaporanBulananRepository, LaporanBulananFilters } from '@/core/repositories/ILaporanBulananRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: ListLaporanBulananUseCase. */
export class ListLaporanBulananUseCase {
  constructor(private repo: ILaporanBulananRepository) {}

  /** Menjalankan logika use case. */
  async execute(filters: LaporanBulananFilters = {}) {
    try {
      const [data, total] = await Promise.all([
        this.repo.findAll(filters),
        this.repo.count(filters),
      ]);
      return ok({ data, total });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Gagal memuat laporan'));
    }
  }
}
