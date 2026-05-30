import { IAktivitasLampiranRepository } from '@/core/repositories/IAktivitasLampiranRepository';

export class ApproveAktivitasLampiranUseCase {
  constructor(private repo: IAktivitasLampiranRepository) {}
  async execute(lampiranId: string, verifiedById: string) {
    try {
      const lampiran = await this.repo.findById(lampiranId);
      if (!lampiran) return { success: false as const, error: 'Lampiran tidak ditemukan' };
      const updated = await this.repo.save(lampiran.approve(verifiedById));
      return { success: true as const, lampiran: updated };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
