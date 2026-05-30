import { IBahanRepository, BahanFilters } from '../../repositories/IBahanRepository';

export class ListBahanUseCase {
  constructor(private repo: IBahanRepository) {}
  async execute(filters: BahanFilters = {}) {
    try {
      const [data, total] = await Promise.all([
        this.repo.findAll(filters),
        this.repo.count(filters),
      ]);
      return { success: true as const, data, total };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}