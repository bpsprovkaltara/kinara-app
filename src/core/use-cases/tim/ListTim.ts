import { Tim } from '../../entities/Tim';
import { ITimRepository, TimFilters } from '../../repositories/ITimRepository';

export interface ListTimRequest {
  filters?: TimFilters;
}

export interface ListTimResponse {
  success: boolean;
  data: Tim[];
  total: number;
  error?: string;
}

export class ListTimUseCase {
  constructor(private timRepository: ITimRepository) {}

  async execute(request: ListTimRequest = {}): Promise<ListTimResponse> {
    try {
      const filters = { ...request.filters, includeDeleted: request.filters?.includeDeleted || false } as TimFilters;
      const data = await this.timRepository.findAll(filters);
      const total = await this.timRepository.count(filters);
      return { success: true, data, total };
    } catch (error) {
      return { success: false, data: [], total: 0, error: error instanceof Error ? error.message : 'Failed to list tim' };
    }
  }
}
