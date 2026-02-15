import { RKJPT } from '../../entities/RKJPT';
import { IRKJPTRepository, RKJPTFilters } from '../../repositories/IRKJPTRepository';

export interface ListRKJPTRequest {
  filters?: RKJPTFilters;
}

export interface ListRKJPTResponse {
  success: boolean;
  data: RKJPT[];
  total: number;
  error?: string;
}

export class ListRKJPTUseCase {
  constructor(private rkjptRepository: IRKJPTRepository) {}

  async execute(request: ListRKJPTRequest = {}): Promise<ListRKJPTResponse> {
    try {
      const filters = {
        ...request.filters,
        includeDeleted: request.filters?.includeDeleted || false
      } as RKJPTFilters;

      const data = await this.rkjptRepository.findAll(filters);
      const total = await this.rkjptRepository.count(filters);

      return { success: true, data, total };
    } catch (error) {
      return {
        success: false,
        data: [],
        total: 0,
        error: error instanceof Error ? error.message : 'Failed to list RKJPT'
      };
    }
  }
}
