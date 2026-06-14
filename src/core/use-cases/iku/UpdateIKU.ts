/**
 * Modul: Use case: UpdateIKU
 * Tanggung jawab: Operasi bisnis Update IKU pada domain iku.
 */

import { IKU } from '../../entities/IKU';
import { IIKURepository, UpdateIKUDTO } from '../../repositories/IIKURepository';
import { Result, err, ok } from '@/shared-kernel/result';
import { AppError } from '@/application/errors/AppError';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { ConflictError } from '@/application/errors/ConflictError';
import { ValidationError } from '@/application/errors/ValidationError';

export interface UpdateIKURequest {
  id: string;
  data: UpdateIKUDTO;
}

type UpdateIKUValue = { iku: IKU };
type UpdateIKUResponse = Result<UpdateIKUValue, AppError>;

/** Use case: UpdateIKUUseCase. */
export class UpdateIKUUseCase {
  constructor(private ikuRepository: IIKURepository) {}

  /** Menjalankan logika use case. */
  async execute(request: UpdateIKURequest) {
    try {
      const existing = await this.ikuRepository.findById(request.id);

      if (!existing) {
        return err(new NotFoundError('IKU not found'));
      }

      if (existing.isDeleted) {
        return err(new ValidationError('Cannot update deleted IKU'));
      }

      // Check code uniqueness if code is being changed
      if (request.data.code && request.data.code !== existing.code) {
        const codeExists = await this.ikuRepository.codeExists(
          existing.periodeId,
          request.data.code,
          request.id
        );

        if (codeExists) {
          return err(new ConflictError('IKU code already exists'));
        }
      }

      const iku = await this.ikuRepository.update(request.id, request.data);
      return ok({ iku });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update IKU';
      return err(new AppError('APPLICATION_ERROR', message));
    }
  }
}
