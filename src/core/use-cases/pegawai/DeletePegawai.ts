/**
 * Use Case: Delete Pegawai
 *
 * Business logic for soft-deleting a pegawai and deactivating their user account.
 */

import { IPegawaiRepository } from '../../repositories/IPegawaiRepository';
import { err, ok } from '@/shared-kernel/result';
import { DomainError, domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface DeletePegawaiRequest {
  id: string;
}


/** Use case: DeletePegawaiUseCase. */
export class DeletePegawaiUseCase {
  constructor(private pegawaiRepository: IPegawaiRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: DeletePegawaiRequest) {
    try {
      const pegawai = await this.pegawaiRepository.findById(request.id);
      if (!pegawai) {
        return err(domainErrorFromMessage('Pegawai tidak ditemukan'));
      }

      if (pegawai.isDeleted) {
        return err(domainErrorFromMessage('Pegawai sudah dihapus'));
      }

      await this.pegawaiRepository.softDelete(request.id);

      return ok({});
    } catch (error) {
      // Guard repository (Super Admin aktif terakhir → ConflictError) diteruskan apa adanya.
      if (error instanceof DomainError) return err(error);
      return err(unexpectedDomainError(error, 'Gagal menghapus pegawai'));
    }
  }
}
