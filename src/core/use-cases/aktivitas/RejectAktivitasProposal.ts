import { IAktivitasRepository } from '@/core/repositories/IAktivitasRepository';

export class RejectAktivitasProposalUseCase {
  constructor(private repo: IAktivitasRepository) {}
  async execute(aktivitasId: string, approvedById: string, rejectionReason: string) {
    try {
      const aktivitas = await this.repo.findById(aktivitasId);
      if (!aktivitas) return { success: false as const, error: 'Aktivitas tidak ditemukan' };
      if (aktivitas.origin !== 'BOTTOM_UP' || aktivitas.approvalStatus !== 'USULAN') {
        return { success: false as const, error: 'Bukan usulan yang menunggu persetujuan' };
      }
      const updated = await this.repo.update(aktivitasId, {
        approvalStatus: 'DITOLAK',
        approvedById,
        approvedAt: new Date(),
        rejectionReason,
      });
      return { success: true as const, aktivitas: updated };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
