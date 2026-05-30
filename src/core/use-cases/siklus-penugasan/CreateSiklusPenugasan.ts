import { ISiklusPenugasanRepository, CreateSiklusDTO } from '@/core/repositories/ISiklusPenugasanRepository';

export class CreateSiklusPenugasanUseCase {
  constructor(private repo: ISiklusPenugasanRepository) {}
  async execute(data: CreateSiklusDTO) {
    try {
      const existing = await this.repo.findOpenByTim(data.timId, data.jenis, data.startDate);
      if (existing) {
        return { success: false as const, error: 'Siklus untuk periode ini sudah ada' };
      }
      const siklus = await this.repo.create(data);
      return { success: true as const, siklus };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
