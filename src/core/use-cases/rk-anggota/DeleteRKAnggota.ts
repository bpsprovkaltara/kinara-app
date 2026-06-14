/**
 * Modul: Use case: DeleteRKAnggota
 * Tanggung jawab: Operasi bisnis Delete RKAnggota pada domain rk-anggota.
 */

import { IRKAnggotaRepository } from '../../repositories/IRKAnggotaRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface DeleteRKAnggotaRequest {
  id: string;
}


/** Use case: DeleteRKAnggotaUseCase. */
export class DeleteRKAnggotaUseCase {
  constructor(private rkAnggotaRepository: IRKAnggotaRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: DeleteRKAnggotaRequest) {
    try {
      const rkAnggota = await this.rkAnggotaRepository.findById(request.id);
      if (!rkAnggota) return err(domainErrorFromMessage('RK Anggota not found'));
      if (rkAnggota.isDeleted) return err(domainErrorFromMessage('RK Anggota is already deleted'));
      await this.rkAnggotaRepository.softDelete(request.id);
      return ok({});
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to delete rk anggota'));
    }
  }
}
