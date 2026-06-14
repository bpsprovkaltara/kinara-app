/**
 * Use Case: Update UnitKerja
 *
 * Business logic for updating a unit kerja.
 */

import { UnitKerja } from '../../entities/UnitKerja';
import { IUnitKerjaRepository, UpdateUnitKerjaDTO } from '../../repositories/IUnitKerjaRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface UpdateUnitKerjaRequest {
  id: string;
  data: UpdateUnitKerjaDTO;
}


/** Use case: UpdateUnitKerjaUseCase. */
export class UpdateUnitKerjaUseCase {
  constructor(private repository: IUnitKerjaRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: UpdateUnitKerjaRequest) {
    try {
      const existing = await this.repository.findById(request.id);
      if (!existing) {
        return err(domainErrorFromMessage('Unit kerja tidak ditemukan'));
      }

      if (existing.isDeleted) {
        return err(domainErrorFromMessage('Tidak dapat mengubah unit kerja yang sudah dihapus'));
      }

      if (request.data.code && request.data.code !== existing.code) {
        const codeExists = await this.repository.codeExists(
          request.data.code,
          request.id
        );
        if (codeExists) {
          return err(domainErrorFromMessage('Kode unit kerja sudah digunakan'));
        }
      }

      const unitKerja = await this.repository.update(request.id, request.data);
      return ok({ unitKerja });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Gagal mengubah unit kerja'));
    }
  }
}
