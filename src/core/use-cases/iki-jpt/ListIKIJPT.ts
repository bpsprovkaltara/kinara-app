import { IKIJPT } from '../../entities/IKIJPT';
import { IIKIJPTRepository, IKIJPTFilters } from '../../repositories/IIKIJPTRepository';

export interface ListIKIJPTRequest {
  filters?: IKIJPTFilters;
}

export interface ListIKIJPTResponse {
  success: boolean;
  data: IKIJPT[];
  total: number;
  error?: string;
}

export class ListIKIJPTUseCase {
  constructor(private ikiJptRepository: IIKIJPTRepository) {}

  async execute(request: ListIKIJPTRequest = {}): Promise<ListIKIJPTResponse> {
    try {
      const filters = {
        ...request.filters,
        includeDeleted: request.filters?.includeDeleted || false,
      } as IKIJPTFilters;

      const data = await this.ikiJptRepository.findAll(filters);
      const total = await this.ikiJptRepository.count(filters);

      return { success: true, data, total };
    } catch (error) {
      return {
        success: false,
        data: [],
        total: 0,
        error: error instanceof Error ? error.message : 'Failed to list IKI-JPT',
      };
    }
  }
}
