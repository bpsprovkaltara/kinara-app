/**
 * Modul: Use case: ApproveAktivitasProposal
 * Tanggung jawab: Operasi bisnis Approve Aktivitas Proposal pada domain aktivitas.
 */

import { IAktivitasRepository } from '@/core/repositories/IAktivitasRepository';
import { requireRkAktif } from '@/core/services/aktivitas-status-tautan';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: ApproveAktivitasProposalUseCase. */
export class ApproveAktivitasProposalUseCase {
  constructor(private repo: IAktivitasRepository) {}
  /** Menjalankan logika use case. */
  async execute(aktivitasId: string, approvedById: string, siklusId?: string | null) {
    try {
      const aktivitas = await this.repo.findById(aktivitasId);
      if (!aktivitas) return err(domainErrorFromMessage('Aktivitas tidak ditemukan'));
      // Review, penilaian, dan usulan menuntut RK aktif (M2 §4.3).
      const rk = requireRkAktif(aktivitas);
      if (rk.error) return err(rk.error);
      if (aktivitas.origin !== 'BOTTOM_UP' || aktivitas.approvalStatus !== 'USULAN') {
        return err(domainErrorFromMessage('Bukan usulan yang menunggu persetujuan'));
      }
      const updated = await this.repo.update(aktivitasId, {
        approvalStatus: 'DISETUJUI',
        approvedById,
        approvedAt: new Date(),
        rejectionReason: null,
        siklusId: siklusId ?? aktivitas.siklusId ?? null,
        status: 'TODO',
      });
      return ok({ aktivitas: updated });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}
