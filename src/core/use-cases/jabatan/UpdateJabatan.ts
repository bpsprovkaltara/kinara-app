import { IJabatanRepository, UpdateJabatanDTO } from '@/core/repositories/IJabatanRepository';

export class UpdateJabatanUseCase {
  constructor(private repo: IJabatanRepository) {}
  async execute(id: string, data: UpdateJabatanDTO) {
    try {
      const row = await this.repo.update(id, data);
      return { success: true as const, jabatan: row };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
