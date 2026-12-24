/**
 * Modul: Use case: UpdateAnggotaTimStatus (issue #54)
 * Tanggung jawab: Ubah status lapangan (SESUAI/TIDAK_AKTIF) + catatan pada
 *   satu baris AnggotaTim. Otorisasi (self/ketua/Kepala/Bagian Umum) adalah
 *   tanggung jawab route (lihat access policy di sana) — use case ini hanya
 *   menjaga invariant domain: baris harus ada (belum-berakhir dijaga repository).
 */

import { AnggotaTim, StatusKeanggotaanTim } from '../../entities/AnggotaTim';
import { IAnggotaTimRepository } from '../../repositories/IAnggotaTimRepository';
import { err, ok } from '@/shared-kernel/result';
import { DomainError, NotFoundError, unexpectedDomainError } from '@/core/errors/domain-error';

export interface UpdateAnggotaTimStatusRequest {
  id: string;
  status: StatusKeanggotaanTim;
  catatan?: string | null;
  /** Pegawai.id aktor — disimpan sebagai statusDiubahOlehId. */
  statusDiubahOlehId: string;
  /** User.id aktor — dipakai ActivityLog.actorId. */
  actorUserId: string;
}

/** Use case: UpdateAnggotaTimStatusUseCase. */
export class UpdateAnggotaTimStatusUseCase {
  constructor(private anggotaTimRepository: IAnggotaTimRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: UpdateAnggotaTimStatusRequest) {
    try {
      const existing = await this.anggotaTimRepository.findByIdIncludingDeleted(request.id);
      if (!existing) {
        return err(new NotFoundError('Anggota tim tidak ditemukan'));
      }

      // Keanggotaan yang sudah berakhir (tanggalSelesai/deletedAt terisi) tidak boleh diubah
      // statusnya (ConflictError) — dijaga repository SESUDAH kunci tim, supaya tim terhapus
      // (NotFoundError) selalu menang atas 409 ini (issue #58).

      const anggotaTim: AnggotaTim = await this.anggotaTimRepository.updateStatus(request.id, {
        status: request.status,
        catatan: request.catatan ?? null,
        statusDiubahOlehId: request.statusDiubahOlehId,
        actorUserId: request.actorUserId,
      });

      return ok({ anggotaTim });
    } catch (error) {
      // Repository menolak tim terhapus/sedang dihapus dengan NotFoundError (issue #58) —
      // pertahankan kodenya agar boundary HTTP memetakan 404, bukan 500.
      if (error instanceof DomainError) return err(error);
      return err(unexpectedDomainError(error, 'Gagal mengubah status keanggotaan tim'));
    }
  }
}
