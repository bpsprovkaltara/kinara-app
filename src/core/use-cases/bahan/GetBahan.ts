import { IBahanRepository } from '../../repositories/IBahanRepository';

export class GetBahanUseCase {
  constructor(private repo: IBahanRepository) {}
  async execute(id: string) {
    const bahan = await this.repo.findById(id);
    if (!bahan) return { success: false as const, error: 'Bahan not found' };
    return { success: true as const, bahan };
  }
}