/**
 * Modul: Use case: DeleteKegiatan
 * Tanggung jawab: Operasi bisnis Delete Kegiatan pada domain kegiatan.
 */

import { IKegiatanRepository } from '../../repositories/IKegiatanRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface DeleteKegiatanRequest {
  id: string;
}

/** Use case: DeleteKegiatanUseCase. */
export class DeleteKegiatanUseCase {
  constructor(private repo: IKegiatanRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: DeleteKegiatanRequest) {
    try {
      const existing = await this.repo.findById(req.id);
      if (!existing || existing.isDeleted) {
        return err(domainErrorFromMessage('Kegiatan tidak ditemukan'));
      }
      await this.repo.softDelete(req.id);
      return ok({});
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to delete kegiatan'));
    }
  }
}
