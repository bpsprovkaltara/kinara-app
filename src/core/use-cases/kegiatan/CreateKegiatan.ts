/**
 * Modul: Use case: CreateKegiatan
 * Tanggung jawab: Operasi bisnis Create Kegiatan pada domain kegiatan.
 */

import { Kegiatan } from '../../entities/Kegiatan';
import { IKegiatanRepository, CreateKegiatanDTO } from '../../repositories/IKegiatanRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface CreateKegiatanRequest extends CreateKegiatanDTO {}


/** Use case: CreateKegiatanUseCase. */
export class CreateKegiatanUseCase {
  constructor(private repo: IKegiatanRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: CreateKegiatanRequest) {
    try {
      if (req.code) {
        const exists = await this.repo.codeExists(req.proyekId, req.code);
        if (exists) {
          return err(domainErrorFromMessage('Kode kegiatan sudah dipakai di proyek ini'));
        }
      }
      const kegiatan = await this.repo.create(req);
      return ok({ kegiatan });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to create kegiatan'));
    }
  }
}
