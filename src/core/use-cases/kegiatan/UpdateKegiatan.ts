/**
 * Modul: Use case: UpdateKegiatan
 * Tanggung jawab: Operasi bisnis Update Kegiatan pada domain kegiatan.
 */

import { Kegiatan } from '../../entities/Kegiatan';
import { IKegiatanRepository, UpdateKegiatanDTO } from '../../repositories/IKegiatanRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface UpdateKegiatanRequest {
  id: string;
  data: UpdateKegiatanDTO;
}

/** Use case: UpdateKegiatanUseCase. */
export class UpdateKegiatanUseCase {
  constructor(private repo: IKegiatanRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: UpdateKegiatanRequest) {
    try {
      const existing = await this.repo.findById(req.id);
      if (!existing || existing.isDeleted) {
        return err(domainErrorFromMessage('Kegiatan tidak ditemukan'));
      }
      if (req.data.code && req.data.code !== existing.code) {
        const dup = await this.repo.codeExists(existing.proyekId, req.data.code, req.id);
        if (dup) return err(domainErrorFromMessage('Kode kegiatan sudah dipakai di proyek ini'));
      }
      const kegiatan = await this.repo.update(req.id, req.data);
      return ok({ kegiatan });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to update kegiatan'));
    }
  }
}
