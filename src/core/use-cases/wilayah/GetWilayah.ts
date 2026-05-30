import { IWilayahRepository, WilayahFilters } from '@/core/repositories/IWilayahRepository';

export class GetWilayahUseCase {
  constructor(private repo: IWilayahRepository) {}
  async execute(id: string) {
    try {
      const row = await this.repo.findById(id);
      if (!row) return { success: false as const, error: "Not found" };
      return { success: true as const, wilayah: row };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
