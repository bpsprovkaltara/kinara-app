import { IBahanRepository } from '../../repositories/IBahanRepository';

export class DeleteBahanUseCase {
  constructor(private repo: IBahanRepository) {}
  async execute(id: string) {
    try {
      await this.repo.softDelete(id);
      return { success: true as const };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}