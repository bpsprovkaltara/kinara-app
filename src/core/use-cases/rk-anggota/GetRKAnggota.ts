/**
 * Modul: Use case: GetRKAnggota
 * Tanggung jawab: Operasi bisnis Get RKAnggota pada domain rk-anggota.
 */

import { RKAnggota } from '../../entities/RKAnggota';
import { IRKAnggotaRepository } from '../../repositories/IRKAnggotaRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface GetRKAnggotaRequest {
  id: string;
}


/** Use case: GetRKAnggotaUseCase. */
export class GetRKAnggotaUseCase {
  constructor(private rkAnggotaRepository: IRKAnggotaRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: GetRKAnggotaRequest) {
    try {
      const rkAnggota = await this.rkAnggotaRepository.findById(request.id);
      if (!rkAnggota) return err(domainErrorFromMessage('RK Anggota not found'));
      if (rkAnggota.isDeleted) return err(domainErrorFromMessage('RK Anggota not found'));
      return ok({ rkAnggota });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to get rk anggota'));
    }
  }
}
