/**
 * Modul: Use case: CreateRKAnggota
 * Tanggung jawab: Operasi bisnis Create RKAnggota pada domain rk-anggota.
 */

import { RKAnggota } from '../../entities/RKAnggota';
import { IRKAnggotaRepository, CreateRKAnggotaDTO } from '../../repositories/IRKAnggotaRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface CreateRKAnggotaRequest {
  proyekId: string;
  pegawaiIds: string[];
  code?: string;
  name: string;
  description?: string;
  status?: string;
  sortOrder?: number;
}


/** Use case: CreateRKAnggotaUseCase. */
export class CreateRKAnggotaUseCase {
  constructor(private rkAnggotaRepository: IRKAnggotaRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: CreateRKAnggotaRequest) {
    try {
      // Only validate if code is provided (otherwise auto-generated in repo)
      if (request.code) {
        const codeExists = await this.rkAnggotaRepository.codeExists(
          request.proyekId,
          request.code
        );
        if (codeExists) {
          return err(domainErrorFromMessage('RK Anggota code already exists in this Proyek'));
        }
      }
      const pegawaiIds = [...new Set(request.pegawaiIds)];
      const rkAnggota = await this.rkAnggotaRepository.create({ ...request, pegawaiIds });
      return ok({ rkAnggota, addedPegawaiIds: pegawaiIds });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to create rk anggota'));
    }
  }
}
