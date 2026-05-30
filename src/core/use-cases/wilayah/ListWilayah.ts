import { IWilayahRepository, WilayahFilters } from '@/core/repositories/IWilayahRepository';

export class ListWilayahUseCase {
  constructor(private repo: IWilayahRepository) {}
  async execute(filters: WilayahFilters = {}) {
    try {
      const [data, total] = await Promise.all([this.repo.findAll(filters), this.repo.count(filters)]);
      return { success: true as const, data, total };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
