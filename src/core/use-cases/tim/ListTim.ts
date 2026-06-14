/**
 * Modul: Use case: ListTim
 * Tanggung jawab: Operasi bisnis List Tim pada domain tim.
 */

import { Tim } from '../../entities/Tim';
import { ITimRepository, TimFilters } from '../../repositories/ITimRepository';
import { Result, err, ok } from '@/shared-kernel/result';
import { AppError } from '@/application/errors/AppError';

export interface ListTimRequest {
  filters?: TimFilters;
}

type ListTimValue = {
  data: Tim[];
  total: number;
};
type ListTimResponse = Result<ListTimValue, AppError>;

/** Use case: ListTimUseCase. */
export class ListTimUseCase {
  constructor(private timRepository: ITimRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: ListTimRequest = {}) {
    try {
      const filters = { ...request.filters, includeDeleted: request.filters?.includeDeleted || false } as TimFilters;
      const data = await this.timRepository.findAll(filters);
      const total = await this.timRepository.count(filters);
      return ok({ data, total });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to list tim';
      return err(new AppError('APPLICATION_ERROR', message));
    }
  }
}
