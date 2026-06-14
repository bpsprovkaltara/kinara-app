/**
 * Modul: Use case: AddAnggotaTim
 * Tanggung jawab: Operasi bisnis Add Anggota Tim pada domain tim.
 */

import { AnggotaTim } from '../../entities/AnggotaTim';
import { IAnggotaTimRepository } from '../../repositories/IAnggotaTimRepository';
import { IPegawaiRepository } from '../../repositories/IPegawaiRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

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

      // If adding as ketua, demote existing ketua first (only one ketua allowed)
      if (request.isKetua) {
        const allMembers = await this.anggotaTimRepository.findAll({ timId: request.timId });
        for (const member of allMembers) {
          if (member.isKetua) {
            await this.anggotaTimRepository.update(member.id, { isKetua: false });
          }
        }

        await this.pegawaiRepository.update(request.pegawaiId, { role: 'ATASAN' });
      }

      const anggotaTim = await this.anggotaTimRepository.create(request);
      return ok({ anggotaTim });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to add anggota tim'));
    }
  }
}
