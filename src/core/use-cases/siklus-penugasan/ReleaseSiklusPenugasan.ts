import { ISiklusPenugasanRepository } from '@/core/repositories/ISiklusPenugasanRepository';

export class ReleaseSiklusPenugasanUseCase {
  constructor(private repo: ISiklusPenugasanRepository) {}
  async execute(siklusId: string, releasedById: string) {
    try {
      const siklus = await this.repo.findById(siklusId);
      if (!siklus) return { success: false as const, error: 'Siklus tidak ditemukan' };
      const released = siklus.release(releasedById);
      const saved = await this.repo.save(released);
      return { success: true as const, siklus: saved };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
