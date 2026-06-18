/**
 * Modul: Use case: UpdateAnggotaTim
 * Tanggung jawab: Operasi bisnis Update Anggota Tim pada domain tim.
 */

import { AnggotaTim } from '../../entities/AnggotaTim';
import { IAnggotaTimRepository } from '../../repositories/IAnggotaTimRepository';
import { IPegawaiRepository } from '../../repositories/IPegawaiRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface UpdateAnggotaTimRequest {
  id: string;
  isKetua: boolean;
}


/** Use case: UpdateAnggotaTimUseCase. */
export class UpdateAnggotaTimUseCase {
  constructor(
    private anggotaTimRepository: IAnggotaTimRepository,
    private pegawaiRepository: IPegawaiRepository
  ) {}

  /** Menjalankan logika use case. */
  async execute(request: UpdateAnggotaTimRequest) {
    try {
      const existing = await this.anggotaTimRepository.findById(request.id);
      if (!existing) {
        return err(domainErrorFromMessage('Anggota tim tidak ditemukan'));
      }

      // If setting as ketua, demote existing ketua first (only one ketua allowed)
      if (request.isKetua) {
        const allMembers = await this.anggotaTimRepository.findAll({ timId: existing.timId });
        for (const member of allMembers) {
          if (member.isKetua && member.id !== request.id) {
            await this.anggotaTimRepository.update(member.id, { isKetua: false });
          }
        }

    
        await this.pegawaiRepository.update(existing.pegawaiId, { role: 'ATASAN' });
      }

      const anggotaTim = await this.anggotaTimRepository.update(request.id, {
        isKetua: request.isKetua,
      });

      return ok({ anggotaTim });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Gagal mengubah role anggota tim'));
    }
  }
}
