/**
 * Modul: Use case: GetRKKetua
 * Tanggung jawab: Operasi bisnis Get RKKetua pada domain rk-ketua.
 */

import { RKKetua } from '../../entities/RKKetua';
import { IRKKetuaRepository } from '../../repositories/IRKKetuaRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface GetRKKetuaRequest {
  id: string;
}


/** Use case: GetRKKetuaUseCase. */
export class GetRKKetuaUseCase {
  constructor(private rkKetuaRepository: IRKKetuaRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: GetRKKetuaRequest) {
    try {
      const rkKetua = await this.rkKetuaRepository.findById(request.id);
      if (!rkKetua) return err(domainErrorFromMessage('RK Ketua not found'));
      if (rkKetua.isDeleted) return err(domainErrorFromMessage('RK Ketua not found'));
      return ok({ rkKetua });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to get rk ketua'));
    }
  }
}
