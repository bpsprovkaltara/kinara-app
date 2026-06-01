/**
 * Modul: Use case: DeleteIKU
 * Tanggung jawab: Operasi bisnis Delete IKU pada domain iku.
 */

import { IIKURepository } from '../../repositories/IIKURepository';
import { Result, err, ok } from '@/shared-kernel/result';
import { AppError } from '@/application/errors/AppError';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { ValidationError } from '@/application/errors/ValidationError';

export interface DeleteIKURequest {
  id: string;
}

type DeleteIKUValue = { deleted: true };
type DeleteIKUResponse = Result<DeleteIKUValue, AppError> & {
  success: boolean;
  error?: string;
};

/** Use case: DeleteIKUUseCase. */
export class DeleteIKUUseCase {
  constructor(private ikuRepository: IIKURepository) {}

  /** Menjalankan logika use case. */
  async execute(request: DeleteIKURequest): Promise<DeleteIKUResponse> {
    try {
      const existing = await this.ikuRepository.findById(request.id);

      if (!existing) {
        return { ...err(new NotFoundError('IKU not found')), success: false, error: 'IKU not found' } as DeleteIKUResponse;
      }

      if (existing.isDeleted) {
        return { ...err(new ValidationError('IKU is already deleted')), success: false, error: 'IKU is already deleted' } as DeleteIKUResponse;
      }

      await this.ikuRepository.softDelete(request.id);
      return { ...ok({ deleted: true }), success: true } as DeleteIKUResponse;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete IKU';
      return { ...err(new AppError('APPLICATION_ERROR', message)), success: false, error: message } as DeleteIKUResponse;
    }
  }
}
