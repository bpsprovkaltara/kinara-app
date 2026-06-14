/**
 * Modul: Use case: GetTim
 * Tanggung jawab: Operasi bisnis Get Tim pada domain tim.
 */

import { Tim } from '../../entities/Tim';
import { ITimRepository } from '../../repositories/ITimRepository';
import { Result, err, ok } from '@/shared-kernel/result';
import { AppError } from '@/application/errors/AppError';
import { NotFoundError } from '@/application/errors/NotFoundError';

export interface GetTimRequest {
  id: string;
}

type GetTimValue = { tim: Tim };
type GetTimResponse = Result<GetTimValue, AppError>;

/** Use case: GetTimUseCase. */
export class GetTimUseCase {
  constructor(private timRepository: ITimRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: GetTimRequest) {
    try {
      const tim = await this.timRepository.findById(request.id);
      if (!tim || tim.isDeleted) {
        return err(new NotFoundError('Tim not found'));
      }
      return ok({ tim });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to get tim';
      return err(new AppError('APPLICATION_ERROR', message));
    }
  }
}
