import { IKU } from '../../entities/IKU';
import { IIKURepository, IKUFilters } from '../../repositories/IIKURepository';

export interface ListIKURequest {
  filters?: IKUFilters;
}

export interface ListIKUResponse {
  success: boolean;
  data?: IKU[];
  total?: number;
  error?: string;
}

export class ListIKUUseCase {
  constructor(private ikuRepository: IIKURepository) {}

  async execute(request: ListIKURequest): Promise<ListIKUResponse> {
    try {
      const data = await this.ikuRepository.findAll(request.filters);
      const total = await this.ikuRepository.count(request.filters);

      return { success: true, data, total };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to fetch IKU list',
      };
    }
  }
}
