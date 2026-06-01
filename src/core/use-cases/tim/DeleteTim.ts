/**
 * Modul: Use case: DeleteTim
 * Tanggung jawab: Operasi bisnis Delete Tim pada domain tim.
 */

import { ITimRepository } from '../../repositories/ITimRepository';
import { Result, err, ok } from '@/shared-kernel/result';
import { AppError } from '@/application/errors/AppError';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { ValidationError } from '@/application/errors/ValidationError';

export interface DeleteTimRequest {
  id: string;
}

type DeleteTimValue = { deleted: true };
type DeleteTimResponse = Result<DeleteTimValue, AppError> & {
  success: boolean;
  error?: string;
};

/** Use case: DeleteTimUseCase. */
export class DeleteTimUseCase {
  constructor(private timRepository: ITimRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: DeleteTimRequest): Promise<DeleteTimResponse> {
    try {
      const tim = await this.timRepository.findById(request.id);
      if (!tim) {
        return { ...err(new NotFoundError('Tim not found')), success: false, error: 'Tim not found' } as DeleteTimResponse;
      }
      if (tim.isDeleted) {
        return { ...err(new ValidationError('Tim is already deleted')), success: false, error: 'Tim is already deleted' } as DeleteTimResponse;
      }
      await this.timRepository.softDelete(request.id);
      return { ...ok({ deleted: true }), success: true } as DeleteTimResponse;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete tim';
      return { ...err(new AppError('APPLICATION_ERROR', message)), success: false, error: message } as DeleteTimResponse;
    }
  }
}
