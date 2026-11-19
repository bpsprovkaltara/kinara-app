/**
 * Modul: Use case: UpdateAnggotaTim
 * Tanggung jawab: Operasi bisnis Update Anggota Tim pada domain tim.
 */

import { AnggotaTim } from '../../entities/AnggotaTim';
import { IAnggotaTimRepository } from '../../repositories/IAnggotaTimRepository';
import { IPegawaiRepository } from '../../repositories/IPegawaiRepository';
import { err, ok } from '@/shared-kernel/result';
import { DomainError, domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface UpdateAnggotaTimRequest {
  id: string;
  isKetua: boolean;
}


/** Use case: UpdateAnggotaTimUseCase. */
export class UpdateAnggotaTimUseCase {
  constructor(
    private anggotaTimRepository: IAnggotaTimRepository,
    private pegawaiRepository: IPegawaiRepository
  ) {}

  /** Menjalankan logika use case. */
  async execute(request: UpdateAnggotaTimRequest) {
    try {
      const existing = await this.anggotaTimRepository.findById(request.id);
      if (!existing) {
        return err(domainErrorFromMessage('Anggota tim tidak ditemukan'));
      }

      // `isKetua: true` (turunkan ketua lama + role ATASAN, hanya satu ketua) dijalankan
      // repository DI TRANSAKSI YANG SAMA dengan perubahan peran (issue #58): bila tim
      // terhapus atau penulisan ditolak, tidak ada role/ketua lama yang sudah terlanjur berubah.
      const anggotaTim = await this.anggotaTimRepository.update(request.id, {
        isKetua: request.isKetua,
      });

      return ok({ anggotaTim });
    } catch (error) {
      // Repository menolak tim terhapus/sedang dihapus dengan NotFoundError (issue #58) —
      // pertahankan kodenya agar boundary HTTP memetakan 404, bukan 500.
      if (error instanceof DomainError) return err(error);
      return err(unexpectedDomainError(error, 'Gagal mengubah role anggota tim'));
    }
  }
}
