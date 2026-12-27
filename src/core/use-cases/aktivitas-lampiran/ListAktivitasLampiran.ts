/**
 * Modul: Use case: ListAktivitasLampiran
 * Tanggung jawab: Operasi bisnis List Aktivitas Lampiran pada domain aktivitas-lampiran.
 */

import { IAktivitasLampiranRepository } from '@/core/repositories/IAktivitasLampiranRepository';
import { IAktivitasRepository } from '@/core/repositories/IAktivitasRepository';
import { alasanTolakHapusBukti, type PelakuHapusBukti } from '@/core/services/hapus-bukti-dukung';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: ListAktivitasLampiranUseCase. */
export class ListAktivitasLampiranUseCase {
  constructor(
    private aktivitasRepo: IAktivitasRepository,
    private repo: IAktivitasLampiranRepository,
  ) {}
  /** Daftar bukti beserta apakah `pelaku` boleh menghapusnya, agar klien tidak menyalin aturannya. */
  async execute(aktivitasId: string, pelaku: PelakuHapusBukti) {
    try {
      const aktivitas = await this.aktivitasRepo.findById(aktivitasId);
      if (!aktivitas) return err(domainErrorFromMessage('Aktivitas tidak ditemukan'));
      const data = await this.repo.findByAktivitasId(aktivitasId);
      return ok({
        data: data.map((lampiran) => ({
          lampiran,
          canDelete: alasanTolakHapusBukti(lampiran, aktivitas.status, pelaku) === null,
        })),
      });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}
