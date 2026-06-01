/**
 * Modul: Use case: UpdateTim
 * Tanggung jawab: Operasi bisnis Update Tim pada domain tim.
 */

import { Tim } from '../../entities/Tim';
import { ITimRepository, UpdateTimDTO } from '../../repositories/ITimRepository';
import { Result, err, ok } from '@/shared-kernel/result';
import { AppError } from '@/application/errors/AppError';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { ValidationError } from '@/application/errors/ValidationError';

export interface UpdateTimRequest {
  id: string;
  data: UpdateTimDTO;
}

type UpdateTimValue = { tim: Tim };
type UpdateTimResponse = Result<UpdateTimValue, AppError> & {
  success: boolean;
  tim?: Tim;
  error?: string;
};

/** Use case: UpdateTimUseCase. */
export class UpdateTimUseCase {
  constructor(private timRepository: ITimRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: UpdateTimRequest): Promise<UpdateTimResponse> {
    try {
      const existing = await this.timRepository.findById(request.id);
      if (!existing) {
        return { ...err(new NotFoundError('Tim not found')), success: false, error: 'Tim not found' } as UpdateTimResponse;
      }
      if (existing.isDeleted) {
        return { ...err(new ValidationError('Cannot update deleted tim')), success: false, error: 'Cannot update deleted tim' } as UpdateTimResponse;
      }
      const tim = await this.timRepository.update(request.id, request.data);
      return { ...ok({ tim }), success: true, tim } as UpdateTimResponse;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update tim';
      return { ...err(new AppError('APPLICATION_ERROR', message)), success: false, error: message } as UpdateTimResponse;
    }
  }
}
