/**
 * Modul: Use case: AddAnggotaTim
 * Tanggung jawab: Operasi bisnis Add Anggota Tim pada domain tim.
 */

import { AnggotaTim } from '../../entities/AnggotaTim';
import { IAnggotaTimRepository } from '../../repositories/IAnggotaTimRepository';
import { IPegawaiRepository } from '../../repositories/IPegawaiRepository';
import { err, ok } from '@/shared-kernel/result';
import { DomainError, domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface AddAnggotaTimRequest {
  timId: string;
  pegawaiId: string;
  isKetua?: boolean;
}


/** Use case: AddAnggotaTimUseCase. */
export class AddAnggotaTimUseCase {
  constructor(
    private anggotaTimRepository: IAnggotaTimRepository,
    private pegawaiRepository: IPegawaiRepository
  ) {}

  /** Menjalankan logika use case. */
  async execute(request: AddAnggotaTimRequest) {
    try {
      const existing = await this.anggotaTimRepository.findByTimAndPegawai(request.timId, request.pegawaiId);
      if (existing && !existing.isDeleted) {
        return err(domainErrorFromMessage('Pegawai is already a member of this tim'));
      }

      // `isKetua: true` (turunkan ketua lama + role ATASAN, hanya satu ketua) dijalankan
      // repository DI TRANSAKSI YANG SAMA dengan penulisan keanggotaan (issue #58): bila tim
      // terhapus atau penulisan ditolak, tidak ada role/ketua lama yang sudah terlanjur berubah.
      const anggotaTim = await this.anggotaTimRepository.create(request);
      return ok({ anggotaTim });
    } catch (error) {
      // Repository menolak tim terhapus/tidak ada dengan NotFoundError (balapan dengan
      // hapus tim, issue #58) — pertahankan kodenya agar boundary HTTP memetakan 404, bukan 500.
      if (error instanceof DomainError) return err(error);
      return err(unexpectedDomainError(error, 'Failed to add anggota tim'));
    }
  }
}
