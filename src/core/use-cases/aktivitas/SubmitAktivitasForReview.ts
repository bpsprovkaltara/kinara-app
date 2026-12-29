/**
 * Modul: Use case: SubmitAktivitasForReview
 * Tanggung jawab: Operasi bisnis Submit Aktivitas For Review pada domain aktivitas.
 */

import { IAktivitasRepository } from '@/core/repositories/IAktivitasRepository';
import { IAktivitasLampiranRepository } from '@/core/repositories/IAktivitasLampiranRepository';
import { IKategoriPekerjaanRepository } from '@/core/repositories/IKategoriPekerjaanRepository';
import { requireRkAktif } from '@/core/services/aktivitas-status-tautan';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: SubmitAktivitasForReviewUseCase. */
export class SubmitAktivitasForReviewUseCase {
  constructor(
    private aktivitasRepo: IAktivitasRepository,
    private lampiranRepo: IAktivitasLampiranRepository,
    private kategoriRepo: IKategoriPekerjaanRepository,
  ) {}

  /** Menjalankan logika use case. */
  async execute(aktivitasId: string) {
    try {
      const aktivitas = await this.aktivitasRepo.findById(aktivitasId);
      if (!aktivitas) return err(domainErrorFromMessage('Aktivitas tidak ditemukan'));
      // Review, penilaian, dan usulan menuntut RK aktif (M2 §4.3).
      const rk = requireRkAktif(aktivitas);
      if (rk.error) return err(rk.error);
      if (!aktivitas.canSubmitForReview()) {
        return err(domainErrorFromMessage('Status aktivitas tidak dapat diajukan untuk review'));
      }

      let minLampiran = 1;
      if (aktivitas.kategoriPekerjaanId) {
        const kategori = await this.kategoriRepo.findById(aktivitas.kategoriPekerjaanId);
        if (kategori) minLampiran = kategori.minLampiran;
      }

      const lampiran = await this.lampiranRepo.findByAktivitasId(aktivitasId);
      // Bukti ditolak yang tertinggal membuat verifikasi selalu kembali ke Revisi.
      if (lampiran.some((l) => l.status === 'REJECTED')) {
        return err(domainErrorFromMessage('Hapus bukti dukung yang ditolak sebelum mengirim verifikasi'));
      }
      if (lampiran.length < minLampiran) {
        return err(domainErrorFromMessage(`Minimal ${minLampiran} bukti dukung diperlukan sebelum submit review`));
      }

      const updated = await this.aktivitasRepo.update(aktivitasId, {
        status: 'REVIEW',
        submittedForReviewAt: new Date(),
      });
      return ok({ aktivitas: updated });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}
