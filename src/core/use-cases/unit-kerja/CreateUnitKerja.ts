/**
 * Use Case: Create UnitKerja
 *
 * Business logic for creating a new unit kerja.
 */

import { UnitKerja } from '../../entities/UnitKerja';
import { IUnitKerjaRepository, CreateUnitKerjaDTO } from '../../repositories/IUnitKerjaRepository';
import { err, ok } from '@/shared-kernel/result';
import { ValidationError, domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface CreateUnitKerjaRequest {
  name: string;
  code: string;
  kepalaId?: string;
  sortOrder?: number;
  slug?: string;
  logo?: string;
  address?: string;
  phone?: string;
  email?: string;
  timezone?: string;
  jenisSatker?: 'PROVINSI' | 'KABKOTA';
  indukId?: string;
  createdById?: string;
}


/** Use case: CreateUnitKerjaUseCase. */
export class CreateUnitKerjaUseCase {
  constructor(private repository: IUnitKerjaRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: CreateUnitKerjaRequest) {
    try {
      const codeExists = await this.repository.codeExists(request.code);
      if (codeExists) {
        return err(domainErrorFromMessage('Kode unit kerja sudah digunakan'));
      }

      if (request.indukId) {
        const induk = await this.repository.findById(request.indukId);
        if (!induk?.isProvinsi() || request.jenisSatker !== 'KABKOTA') {
          return err(new ValidationError('Satker induk harus BPS Provinsi dan hanya berlaku untuk satker kabupaten/kota'));
        }
      }

      const unitKerja = await this.repository.create({
        ...request,
        sortOrder: request.sortOrder || 65535,
      });

      return ok({ unitKerja });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Gagal membuat unit kerja'));
    }
  }
}
