/**
 * Modul: Use case: UpdateRKAnggota
 * Tanggung jawab: Operasi bisnis Update RKAnggota pada domain rk-anggota.
 */

import { RKAnggota } from '../../entities/RKAnggota';
import { IRKAnggotaRepository, UpdateRKAnggotaDTO } from '../../repositories/IRKAnggotaRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface UpdateRKAnggotaRequest {
  id: string;
  data: UpdateRKAnggotaDTO;
}


/** Use case: UpdateRKAnggotaUseCase. */
export class UpdateRKAnggotaUseCase {
  constructor(private rkAnggotaRepository: IRKAnggotaRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: UpdateRKAnggotaRequest) {
    try {
      const existing = await this.rkAnggotaRepository.findById(request.id);
      if (!existing) return err(domainErrorFromMessage('RK Anggota not found'));
      if (existing.isDeleted) return err(domainErrorFromMessage('Cannot update deleted rk anggota'));

      // Validate code uniqueness if code is being changed
      if (request.data.code && request.data.code !== existing.code) {
        const codeExists = await this.rkAnggotaRepository.codeExists(
          existing.proyekId,
          request.data.code,
          request.id
        );

        if (codeExists) {
          return err(domainErrorFromMessage('RK Anggota code already exists'));
        }
      }

      const rkAnggota = await this.rkAnggotaRepository.update(request.id, request.data);
      return ok({ rkAnggota });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to update rk anggota'));
    }
  }
}
