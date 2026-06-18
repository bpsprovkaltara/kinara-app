/**
 * Use Case: Get Pegawai
 *
 * Business logic for retrieving a pegawai by ID.
 */

import { Pegawai } from '../../entities/Pegawai';
import { IPegawaiRepository } from '../../repositories/IPegawaiRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface GetPegawaiRequest {
  id: string;
}


/** Use case: GetPegawaiUseCase. */
export class GetPegawaiUseCase {
  constructor(private pegawaiRepository: IPegawaiRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: GetPegawaiRequest) {
    try {
      const pegawai = await this.pegawaiRepository.findById(request.id);

      if (!pegawai) {
        return err(domainErrorFromMessage('Pegawai tidak ditemukan'));
      }

      if (pegawai.isDeleted) {
        return err(domainErrorFromMessage('Pegawai tidak ditemukan'));
      }

      return ok({ pegawai });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Gagal mengambil data pegawai'));
    }
  }
}
