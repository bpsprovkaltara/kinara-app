/**
 * Modul: Use case: ListIKU
 * Tanggung jawab: Operasi bisnis List IKU pada domain iku.
 */

import { IKU } from '../../entities/IKU';
import { IIKURepository, IKUFilters } from '../../repositories/IIKURepository';
import { Result, err, ok } from '@/shared-kernel/result';
import { AppError } from '@/application/errors/AppError';

export interface ListIKURequest {
  filters?: IKUFilters;
}

type ListIKUValue = {
  data: IKU[];
  total: number;
};
type ListIKUResponse = Result<ListIKUValue, AppError>;

/** Use case: ListIKUUseCase. */
export class ListIKUUseCase {
  constructor(private ikuRepository: IIKURepository) {}

  /** Menjalankan logika use case. */
  async execute(request: ListIKURequest) {
    try {
      const data = await this.ikuRepository.findAll(request.filters);
      const total = await this.ikuRepository.count(request.filters);

      return ok({ data, total });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to fetch IKU list';
      return err(new AppError('APPLICATION_ERROR', message));
    }
  }
}
