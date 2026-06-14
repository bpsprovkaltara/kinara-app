/**
 * Modul: Use case: GetKegiatan
 * Tanggung jawab: Operasi bisnis Get Kegiatan pada domain kegiatan.
 */

import { Kegiatan } from '../../entities/Kegiatan';
import { IKegiatanRepository } from '../../repositories/IKegiatanRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface GetKegiatanRequest {
  id: string;
}

/** Use case: GetKegiatanUseCase. */
export class GetKegiatanUseCase {
  constructor(private repo: IKegiatanRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: GetKegiatanRequest) {
    try {
      const kegiatan = await this.repo.findById(req.id);
      if (!kegiatan || kegiatan.isDeleted) {
        return err(domainErrorFromMessage('Kegiatan tidak ditemukan'));
      }
      return ok({ kegiatan });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to get kegiatan'));
    }
  }
}
