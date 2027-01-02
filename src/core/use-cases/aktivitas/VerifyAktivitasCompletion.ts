/**
 * Modul: Use case: VerifyAktivitasCompletion
 * Tanggung jawab: Operasi bisnis Verify Aktivitas Completion pada domain aktivitas.
 */

import { IAktivitasRepository } from '@/core/repositories/IAktivitasRepository';
import { IAktivitasLampiranRepository } from '@/core/repositories/IAktivitasLampiranRepository';
import type { Aktivitas } from '@/core/entities/Aktivitas';
import type { DomainError } from '@/core/errors/domain-error';
import { requireRkAktif } from '@/core/services/aktivitas-status-tautan';
import { err, ok } from '@/shared-kernel/result';
import type { Result } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

type VerifyAktivitasCompletionResult = Result<
  { aktivitas: Aktivitas; outcome: 'REVISI' | 'DONE' },
  DomainError
>;

/** Use case: VerifyAktivitasCompletionUseCase. */
export class VerifyAktivitasCompletionUseCase {
  constructor(
    private aktivitasRepo: IAktivitasRepository,
    private lampiranRepo: IAktivitasLampiranRepository,
  ) {}

  /** Menjalankan logika use case. */
  async execute(
    aktivitasId: string,
    penilaian: { rentangNilai?: string; dinilaiById: string },
  ): Promise<VerifyAktivitasCompletionResult> {
    try {
      const aktivitas = await this.aktivitasRepo.findById(aktivitasId);
      if (!aktivitas) return err(domainErrorFromMessage('Aktivitas tidak ditemukan'));
      // Review, penilaian, dan usulan menuntut RK aktif (M2 §4.3).
      const rk = requireRkAktif(aktivitas);
      if (rk.error) return err(rk.error);
      if (!['REVIEW', 'REVIEWED'].includes(aktivitas.status)) {
        return err(domainErrorFromMessage('Aktivitas tidak dalam status REVIEW atau REVIEWED'));
      }

      const hasRejected = await this.lampiranRepo.hasRejectedByAktivitas(aktivitasId);
      if (hasRejected) {
        const updated = await this.aktivitasRepo.kembalikanUntukRevisi(aktivitasId);
        return ok({ aktivitas: updated, outcome: 'REVISI' as const });
      }

      const pending = await this.lampiranRepo.countPendingByAktivitas(aktivitasId);
      if (pending > 0) {
        return err(domainErrorFromMessage('Masih ada lampiran yang belum diverifikasi'));
      }

      const approved = await this.lampiranRepo.countApprovedByAktivitas(aktivitasId);
      if (approved === 0) {
        return err(domainErrorFromMessage('Belum ada lampiran yang disetujui'));
      }
      if (!penilaian.rentangNilai) {
        return err(domainErrorFromMessage('Rentang nilai aktivitas wajib dipilih'));
      }

      const updated = await this.aktivitasRepo.update(aktivitasId, {
        status: 'DONE',
        completedAt: new Date(),
        rentangNilai: penilaian.rentangNilai,
        dinilaiById: penilaian.dinilaiById,
        dinilaiAt: new Date(),
        // Penilaian ketua menggantikan penilaian sistem sebelumnya.
        autoAssessedAt: null,
      });
      return ok({ aktivitas: updated, outcome: 'DONE' as const });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}
