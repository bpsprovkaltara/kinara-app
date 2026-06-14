/**
 * Modul: Use case: CreateAktivitasLampiran
 * Tanggung jawab: Operasi bisnis Create Aktivitas Lampiran pada domain aktivitas-lampiran.
 */

import { IAktivitasLampiranRepository, CreateLampiranDTO } from '@/core/repositories/IAktivitasLampiranRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: CreateAktivitasLampiranUseCase. */
export class CreateAktivitasLampiranUseCase {
  constructor(private repo: IAktivitasLampiranRepository) {}
  /** Menjalankan logika use case. */
  async execute(data: CreateLampiranDTO) {
    try {
      const lampiran = await this.repo.create(data);
      return ok({ lampiran });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}
