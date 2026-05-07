import { Aktivitas } from '../../entities/Aktivitas';
import { IAktivitasRepository, AktivitasFilters } from '../../repositories/IAktivitasRepository';

export interface ListAktivitasRequest {
  filters?: AktivitasFilters;
}
export interface ListAktivitasResponse {
  success: boolean;
  data: Aktivitas[];
  total: number;
  error?: string;
}

export class ListAktivitasUseCase {
  constructor(private repo: IAktivitasRepository) {}

  async execute(req: ListAktivitasRequest = {}): Promise<ListAktivitasResponse> {
    try {
      const filters = { ...req.filters, includeDeleted: req.filters?.includeDeleted || false };
      const data = await this.repo.findAll(filters);
      const total = await this.repo.count(filters);
      return { success: true, data, total };
    } catch (error) {
      return {
        success: false,
        data: [],
        total: 0,
        error: error instanceof Error ? error.message : 'Failed to list aktivitas',
      };
    }
  }
}
