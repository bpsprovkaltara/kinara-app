import { IJabatanRepository, CreateJabatanDTO } from '@/core/repositories/IJabatanRepository';

export class CreateJabatanUseCase {
  constructor(private repo: IJabatanRepository) {}
  async execute(req: CreateJabatanDTO) {
    try {
      const row = await this.repo.create(req);
      return { success: true as const, jabatan: row };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
