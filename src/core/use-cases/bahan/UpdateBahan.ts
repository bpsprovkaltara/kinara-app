import { IBahanRepository, UpdateBahanDTO } from '../../repositories/IBahanRepository';

export class UpdateBahanUseCase {
  constructor(private repo: IBahanRepository) {}
  async execute(id: string, data: UpdateBahanDTO) {
    try {
      const bahan = await this.repo.update(id, data);
      return { success: true as const, bahan };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}