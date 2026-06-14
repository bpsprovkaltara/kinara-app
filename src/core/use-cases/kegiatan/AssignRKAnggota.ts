/**
 * Modul: Use case: AssignRKAnggota
 * Tanggung jawab: Operasi bisnis Assign RKAnggota pada domain kegiatan.
 */

import { IKegiatanRKAnggotaRepository } from '../../repositories/IKegiatanRKAnggotaRepository';
import { KegiatanRKAnggota } from '../../entities/KegiatanRKAnggota';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface AssignRKAnggotaRequest {
  kegiatanId: string;
  rkAnggotaIds: string[];
}

/** Use case: AssignRKAnggotaUseCase. */
export class AssignRKAnggotaUseCase {
  constructor(private repo: IKegiatanRKAnggotaRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: AssignRKAnggotaRequest) {
    try {
      const data = await this.repo.assign(req);
      return ok({ data });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to assign RK Anggota'));
    }
  }
}
