import { IWilayahRepository, CreateWilayahDTO } from '@/core/repositories/IWilayahRepository';

export class CreateWilayahUseCase {
  constructor(private repo: IWilayahRepository) {}
  async execute(req: CreateWilayahDTO) {
    try {
      const row = await this.repo.create(req);
      return { success: true as const, wilayah: row };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
