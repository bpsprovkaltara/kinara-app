import { ISiklusPenugasanRepository, SiklusFilters } from '@/core/repositories/ISiklusPenugasanRepository';

export class ListSiklusPenugasanUseCase {
  constructor(private repo: ISiklusPenugasanRepository) {}
  async execute(filters: SiklusFilters = {}) {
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
