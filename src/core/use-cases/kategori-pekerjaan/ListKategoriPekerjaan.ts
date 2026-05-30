import { IKategoriPekerjaanRepository, KategoriPekerjaanFilters } from '@/core/repositories/IKategoriPekerjaanRepository';

export class ListKategoriPekerjaanUseCase {
  constructor(private repo: IKategoriPekerjaanRepository) {}
  async execute(filters: KategoriPekerjaanFilters = {}) {
    try {
      const data = await this.repo.findAll({ ...filters, isActive: filters.isActive ?? true });
      return { success: true as const, data };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
