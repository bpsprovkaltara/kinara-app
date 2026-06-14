/**
 * Modul: Use case: CreateAktivitas
 * Tanggung jawab: Operasi bisnis Create Aktivitas pada domain aktivitas.
 */

import { Aktivitas } from '../../entities/Aktivitas';
import {
  IAktivitasRepository,
  CreateAktivitasDTO,
} from '../../repositories/IAktivitasRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface CreateAktivitasRequest extends CreateAktivitasDTO {}


/** Use case: CreateAktivitasUseCase. */
export class CreateAktivitasUseCase {
  constructor(private repo: IAktivitasRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: CreateAktivitasRequest) {
    try {
      if (req.status === 'DONE' || req.status === 'REVIEW') {
        return err(domainErrorFromMessage('Aktivitas tidak dapat dibuat langsung dengan status DONE atau REVIEW'));
      }

      if (req.kegiatanId) {
        const match = await this.repo.assertKegiatanProyekMatch(
          req.rkAnggotaId,
          req.kegiatanId,
        );
        if (!match) {
          return err(domainErrorFromMessage('Kegiatan harus berada di proyek yang sama dengan RK Anggota'));
        }
      }
      if (req.code) {
        const exists = await this.repo.codeExists(
          req.rkAnggotaId,
          req.kegiatanId,
          req.code,
        );
        if (exists) {
          return err(domainErrorFromMessage('Kode aktivitas sudah dipakai'));
        }
      }
      const aktivitas = await this.repo.create(req);
      return ok({ aktivitas });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to create aktivitas'));
    }
  }
}
