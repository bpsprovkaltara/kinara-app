import { IJabatanRepository, JabatanFilters } from '@/core/repositories/IJabatanRepository';

export class DeleteJabatanUseCase {
  constructor(private repo: IJabatanRepository) {}
  async execute(id: string) {
    try {
      await this.repo.softDelete(id);
      return { success: true as const };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
