import { IJabatanRepository, JabatanFilters } from '@/core/repositories/IJabatanRepository';

export class ListJabatanUseCase {
  constructor(private repo: IJabatanRepository) {}
  async execute(filters: JabatanFilters = {}) {
    try {
      const [data, total] = await Promise.all([this.repo.findAll(filters), this.repo.count(filters)]);
      return { success: true as const, data, total };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
