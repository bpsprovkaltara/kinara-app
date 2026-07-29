/**
 * Modul: Use case: AddAnggotaRKAnggota
 * Tanggung jawab: Operasi bisnis Add Anggota RKAnggota pada domain rk-anggota.
 */

import { IAnggotaRKAnggotaRepository } from '../../repositories/IAnggotaRKAnggotaRepository';
import { AnggotaRKAnggota } from '../../entities/AnggotaRKAnggota';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface AddAnggotaRKAnggotaRequest {
  rkAnggotaId: string;
  pegawaiIds: string[];
}


/** Use case: AddAnggotaRKAnggotaUseCase. */
export class AddAnggotaRKAnggotaUseCase {
  constructor(private repo: IAnggotaRKAnggotaRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: AddAnggotaRKAnggotaRequest) {
    try {
      const result = await this.repo.add({
        ...req,
        pegawaiIds: [...new Set(req.pegawaiIds)],
      });
      return ok(result);
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to add anggota'));
    }
  }
}
