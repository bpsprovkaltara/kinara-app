/**
 * Modul: Use case: ApproveAktivitasProposal
 * Tanggung jawab: Operasi bisnis Approve Aktivitas Proposal pada domain aktivitas.
 */

import { IAktivitasRepository } from '@/core/repositories/IAktivitasRepository';

/** Use case: ApproveAktivitasProposalUseCase. */
export class ApproveAktivitasProposalUseCase {
  constructor(private repo: IAktivitasRepository) {}
  /** Menjalankan logika use case. */
  async execute(aktivitasId: string, approvedById: string, siklusId?: string | null) {
    try {
      const aktivitas = await this.repo.findById(aktivitasId);
      if (!aktivitas) return { success: false as const, error: 'Aktivitas tidak ditemukan' };
      if (aktivitas.origin !== 'BOTTOM_UP' || aktivitas.approvalStatus !== 'USULAN') {
        return { success: false as const, error: 'Bukan usulan yang menunggu persetujuan' };
      }
      const updated = await this.repo.update(aktivitasId, {
        approvalStatus: 'DISETUJUI',
        approvedById,
        approvedAt: new Date(),
        rejectionReason: null,
        siklusId: siklusId ?? aktivitas.siklusId ?? null,
        status: 'TODO',
      });
      return { success: true as const, aktivitas: updated };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
