/**
 * Modul: Use case: VerifyAktivitasCompletion
 * Tanggung jawab: Operasi bisnis Verify Aktivitas Completion pada domain aktivitas.
 */

import { IAktivitasRepository } from '@/core/repositories/IAktivitasRepository';
import { IAktivitasLampiranRepository } from '@/core/repositories/IAktivitasLampiranRepository';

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
  ) {
    try {
      const aktivitas = await this.aktivitasRepo.findById(aktivitasId);
      if (!aktivitas) return { success: false as const, error: 'Aktivitas tidak ditemukan' };
      if (!['REVIEW', 'REVIEWED'].includes(aktivitas.status)) {
        return { success: false as const, error: 'Aktivitas tidak dalam status REVIEW atau REVIEWED' };
      }

      const hasRejected = await this.lampiranRepo.hasRejectedByAktivitas(aktivitasId);
      if (hasRejected) {
        const updated = await this.aktivitasRepo.update(aktivitasId, { status: 'REVISI' });
        return { success: true as const, aktivitas: updated, outcome: 'REVISI' as const };
      }

      const pending = await this.lampiranRepo.countPendingByAktivitas(aktivitasId);
      if (pending > 0) {
        return { success: false as const, error: 'Masih ada lampiran yang belum diverifikasi' };
      }

      const approved = await this.lampiranRepo.countApprovedByAktivitas(aktivitasId);
      if (approved === 0) {
        return { success: false as const, error: 'Belum ada lampiran yang disetujui' };
      }
      if (!penilaian.rentangNilai) {
        return { success: false as const, error: 'Rentang nilai aktivitas wajib dipilih' };
      }

      const updated = await this.aktivitasRepo.update(aktivitasId, {
        status: 'DONE',
        completedAt: new Date(),
        rentangNilai: penilaian.rentangNilai,
        dinilaiById: penilaian.dinilaiById,
        dinilaiAt: new Date(),
      });
      return { success: true as const, aktivitas: updated, outcome: 'DONE' as const };
    } catch (e) {
      return { success: false as const, error: e instanceof Error ? e.message : 'Failed' };
    }
  }
}
