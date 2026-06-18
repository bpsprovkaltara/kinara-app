/**
 * Modul: Use case: DeleteLaporanBulanan
 * Tanggung jawab: Soft delete laporan bulanan berdasarkan ID.
 */

import { ILaporanBulananRepository } from '@/core/repositories/ILaporanBulananRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: DeleteLaporanBulananUseCase. */
export class DeleteLaporanBulananUseCase {
  constructor(private repo: ILaporanBulananRepository) {}

  /** Menjalankan logika use case. */
  async execute(id: string) {
    try {
      const laporan = await this.repo.findById(id);
      if (!laporan) return err(domainErrorFromMessage('Laporan tidak ditemukan'));

      await this.repo.softDelete(id);
      return ok({});
    } catch (e) {
      return err(unexpectedDomainError(e, 'Gagal menghapus laporan'));
    }
  }
}
