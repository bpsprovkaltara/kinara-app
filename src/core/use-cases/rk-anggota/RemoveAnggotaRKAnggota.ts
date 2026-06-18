/**
 * Modul: Use case: RemoveAnggotaRKAnggota
 * Tanggung jawab: Operasi bisnis Remove Anggota RKAnggota pada domain rk-anggota.
 */

import { IAnggotaRKAnggotaRepository } from '../../repositories/IAnggotaRKAnggotaRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface RemoveAnggotaRKAnggotaRequest {
  rkAnggotaId: string;
  pegawaiId: string;
}


/** Use case: RemoveAnggotaRKAnggotaUseCase. */
export class RemoveAnggotaRKAnggotaUseCase {
  constructor(private repo: IAnggotaRKAnggotaRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: RemoveAnggotaRKAnggotaRequest) {
    try {
      await this.repo.remove(req.rkAnggotaId, req.pegawaiId);
      return ok({});
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to remove anggota'));
    }
  }
}
