/**
 * Modul: Use case: RejectAktivitasLampiran
 * Tanggung jawab: Operasi bisnis Reject Aktivitas Lampiran pada domain aktivitas-lampiran.
 */

import { IAktivitasLampiranRepository } from '@/core/repositories/IAktivitasLampiranRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: RejectAktivitasLampiranUseCase. */
export class RejectAktivitasLampiranUseCase {
  constructor(private repo: IAktivitasLampiranRepository) {}
  /**
   * Menjalankan logika use case.
   *
   * `aktivitasId` adalah aktivitas yang sudah lolos policy ketua di route.
   * Lampiran wajib milik aktivitas itu; tanpa pengikatan ini ketua tim mana pun
   * dapat memverifikasi lampiran tim lain dengan memasang id aktivitasnya
   * sendiri. Lampiran milik aktivitas lain dijawab "tidak ditemukan" agar
   * keberadaannya tidak bocor.
   */
  async execute(aktivitasId: string, lampiranId: string, verifiedById: string, catatanRevisi: string) {
    try {
      const lampiran = await this.repo.findById(lampiranId);
      if (!lampiran || lampiran.aktivitasId !== aktivitasId) {
        return err(domainErrorFromMessage('Lampiran tidak ditemukan'));
      }
      const updated = await this.repo.save(lampiran.reject(verifiedById, catatanRevisi));
      return ok({ lampiran: updated });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}
