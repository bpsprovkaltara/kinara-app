import { IKIAnggota } from '../../entities/IKIAnggota';
import { IIKIAnggotaRepository, IKIAnggotaFilters } from '../../repositories/IIKIAnggotaRepository';

export interface ListIKIAnggotaRequest {
  filters?: IKIAnggotaFilters;
}

export interface ListIKIAnggotaResponse {
  success: boolean;
  data: IKIAnggota[];
  total: number;
  error?: string;
}

export class ListIKIAnggotaUseCase {
  constructor(private ikiAnggotaRepository: IIKIAnggotaRepository) {}

  async execute(request: ListIKIAnggotaRequest = {}): Promise<ListIKIAnggotaResponse> {
    try {
      const filters = {
        ...request.filters,
        includeDeleted: request.filters?.includeDeleted || false,
      };
      const data = await this.ikiAnggotaRepository.findAll(filters);
      const total = await this.ikiAnggotaRepository.count(filters);
      return { success: true, data, total };
    } catch (error) {
      return {
        success: false,
        data: [],
        total: 0,
        error: error instanceof Error ? error.message : 'Failed to list iki anggota',
      };
    }
  }
}
