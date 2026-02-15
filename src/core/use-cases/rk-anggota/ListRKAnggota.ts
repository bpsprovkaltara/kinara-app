import { RKAnggota } from '../../entities/RKAnggota';
import { IRKAnggotaRepository, RKAnggotaFilters } from '../../repositories/IRKAnggotaRepository';

export interface ListRKAnggotaRequest {
  filters?: RKAnggotaFilters;
}

export interface ListRKAnggotaResponse {
  success: boolean;
  data: RKAnggota[];
  total: number;
  error?: string;
}

export class ListRKAnggotaUseCase {
  constructor(private rkAnggotaRepository: IRKAnggotaRepository) {}

  async execute(request: ListRKAnggotaRequest = {}): Promise<ListRKAnggotaResponse> {
    try {
      const filters = {
        ...request.filters,
        includeDeleted: request.filters?.includeDeleted || false,
      };
      const data = await this.rkAnggotaRepository.findAll(filters);
      const total = await this.rkAnggotaRepository.count(filters);
      return { success: true, data, total };
    } catch (error) {
      return {
        success: false,
        data: [],
        total: 0,
        error: error instanceof Error ? error.message : 'Failed to list rk anggota',
      };
    }
  }
}
