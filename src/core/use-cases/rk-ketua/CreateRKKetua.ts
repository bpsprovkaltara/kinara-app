/**
 * Modul: Use case: CreateRKKetua
 * Tanggung jawab: Operasi bisnis Create RKKetua pada domain rk-ketua.
 */

import { RKKetua } from '../../entities/RKKetua';
import { IRKKetuaRepository, CreateRKKetuaDTO } from '../../repositories/IRKKetuaRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface CreateRKKetuaRequest {
  ikuId: string;
  timId: string;
  code?: string;
  name: string;
  description?: string;
  status?: string;
  sortOrder?: number;
}


/** Use case: CreateRKKetuaUseCase. */
export class CreateRKKetuaUseCase {
  constructor(private rkKetuaRepository: IRKKetuaRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: CreateRKKetuaRequest) {
    try {
      // Only validate if code is provided (otherwise auto-generated in repo)
      if (request.code) {
        const codeExists = await this.rkKetuaRepository.codeExists(request.ikuId, request.code);
        if (codeExists) {
          return err(domainErrorFromMessage('RK Ketua code already exists in this IKU'));
        }
      }
      const rkKetua = await this.rkKetuaRepository.create(request);
      return ok({ rkKetua });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to create rk ketua'));
    }
  }
}
