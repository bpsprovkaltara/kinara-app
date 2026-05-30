import { IWilayahRepository, WilayahFilters } from '@/core/repositories/IWilayahRepository';

export class DeleteWilayahUseCase {
  constructor(private repo: IWilayahRepository) {}
  async execute(id: string) {
    try {
      await this.repo.softDelete(id);
      return { success: true as const };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
