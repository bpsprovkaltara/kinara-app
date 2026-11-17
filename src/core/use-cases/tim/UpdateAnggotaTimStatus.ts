/**
 * Modul: Use case: UpdateAnggotaTimStatus (issue #54)
 * Tanggung jawab: Ubah status lapangan (SESUAI/TIDAK_AKTIF) + catatan pada
 *   satu baris AnggotaTim. Otorisasi (self/ketua/PPK/ADMIN_HR) adalah
 *   tanggung jawab route (lihat access policy di sana) — use case ini hanya
 *   menjaga invariant domain: baris harus ada dan belum berakhir.
 */

import { AnggotaTim, StatusKeanggotaanTim } from '../../entities/AnggotaTim';
import { IAnggotaTimRepository } from '../../repositories/IAnggotaTimRepository';
import { err, ok } from '@/shared-kernel/result';
import { ConflictError, NotFoundError, unexpectedDomainError } from '@/core/errors/domain-error';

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

      // Keanggotaan yang sudah berakhir (tanggalSelesai/deletedAt terisi) tidak
      // boleh diubah statusnya — riwayat tetap seperti saat berakhir.
      if (existing.isDeleted) {
        return err(new ConflictError('Keanggotaan sudah berakhir, status tidak dapat diubah'));
      }

      const anggotaTim: AnggotaTim = await this.anggotaTimRepository.updateStatus(request.id, {
        status: request.status,
        catatan: request.catatan ?? null,
        statusDiubahOlehId: request.statusDiubahOlehId,
        actorUserId: request.actorUserId,
      });

      return ok({ anggotaTim });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Gagal mengubah status keanggotaan tim'));
    }
  }
}
