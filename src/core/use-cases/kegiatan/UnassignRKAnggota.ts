/**
 * Modul: Use case: UnassignRKAnggota
 * Tanggung jawab: Operasi bisnis Unassign RKAnggota pada domain kegiatan.
 */

import { IKegiatanRKAnggotaRepository } from '../../repositories/IKegiatanRKAnggotaRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface UnassignRKAnggotaRequest {
  kegiatanId: string;
  rkAnggotaId: string;
}

/** Use case: UnassignRKAnggotaUseCase. */
export class UnassignRKAnggotaUseCase {
  constructor(private repo: IKegiatanRKAnggotaRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: UnassignRKAnggotaRequest) {
    try {
      await this.repo.unassign(req.kegiatanId, req.rkAnggotaId);
      return ok({});
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to unassign RK Anggota'));
    }
  }
}
