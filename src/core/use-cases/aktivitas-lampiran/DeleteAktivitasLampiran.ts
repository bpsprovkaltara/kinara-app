/**
 * Modul: Use case: DeleteAktivitasLampiran
 * Tanggung jawab: Menghapus bukti dukung: catatannya soft delete, berkasnya dihapus permanen.
 */

import type { EvidenceFileRemover } from '@/core/ports/EvidenceFileRemover';
import type { IAktivitasLampiranRepository } from '@/core/repositories/IAktivitasLampiranRepository';
import type { IAktivitasRepository } from '@/core/repositories/IAktivitasRepository';
import { alasanTolakHapusBukti, type PelakuHapusBukti } from '@/core/services/hapus-bukti-dukung';
import { ConflictError, DomainError, NotFoundError, unexpectedDomainError } from '@/core/errors/domain-error';
import { err, ok, type Result } from '@/shared-kernel/result';

/** Use case: DeleteAktivitasLampiranUseCase. */
export class DeleteAktivitasLampiranUseCase {
  constructor(
    private readonly aktivitasRepo: IAktivitasRepository,
    private readonly lampiranRepo: IAktivitasLampiranRepository,
    private readonly files: EvidenceFileRemover,
  ) {}

  /**
   * `aktivitasId` sudah lolos policy akses di route; bukti milik aktivitas lain dijawab
   * "tidak ditemukan" agar keberadaannya tidak bocor.
   */
  async execute(
    aktivitasId: string,
    lampiranId: string,
    pelaku: PelakuHapusBukti,
  ): Promise<Result<{ fileLeftBehind: boolean }, DomainError>> {
    try {
      const aktivitas = await this.aktivitasRepo.findById(aktivitasId);
      if (!aktivitas) return err(new NotFoundError('Aktivitas tidak ditemukan'));
      const lampiran = await this.lampiranRepo.findById(lampiranId);
      if (!lampiran || lampiran.aktivitasId !== aktivitasId) {
        return err(new NotFoundError('Bukti dukung tidak ditemukan'));
      }
      const alasan = alasanTolakHapusBukti(lampiran, aktivitas.status, pelaku);
      if (alasan) return err(alasan);

      if (!(await this.lampiranRepo.softDeleteUnchanged(lampiran))) {
        return err(new ConflictError('Bukti dukung baru saja berubah. Muat ulang lalu coba lagi'));
      }
      // Sesudah catatan terhapus dan di luar transaksi: kegagalan berkas tidak membatalkan, hanya dilaporkan.
      const fileLeftBehind = await this.files.remove(lampiran.toJSON()).then(() => false, () => true);
      return ok({ fileLeftBehind });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Gagal menghapus bukti dukung'));
    }
  }
}
