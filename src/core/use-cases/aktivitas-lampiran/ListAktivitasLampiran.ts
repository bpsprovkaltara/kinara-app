import { IAktivitasLampiranRepository } from '@/core/repositories/IAktivitasLampiranRepository';

export class ListAktivitasLampiranUseCase {
  constructor(private repo: IAktivitasLampiranRepository) {}
  async execute(aktivitasId: string) {
    try {
      const data = await this.repo.findByAktivitasId(aktivitasId);
      return { success: true as const, data };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
