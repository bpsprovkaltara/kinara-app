import { IWilayahRepository, UpdateWilayahDTO } from '@/core/repositories/IWilayahRepository';

export class UpdateWilayahUseCase {
  constructor(private repo: IWilayahRepository) {}
  async execute(id: string, data: UpdateWilayahDTO) {
    try {
      const row = await this.repo.update(id, data);
      return { success: true as const, wilayah: row };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
