/**
 * Modul: Use case: ListAktivitasLampiran
 * Tanggung jawab: Operasi bisnis List Aktivitas Lampiran pada domain aktivitas-lampiran.
 */

import { IAktivitasLampiranRepository } from '@/core/repositories/IAktivitasLampiranRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: ListAktivitasLampiranUseCase. */
export class ListAktivitasLampiranUseCase {
  constructor(private repo: IAktivitasLampiranRepository) {}
  /** Menjalankan logika use case. */
  async execute(aktivitasId: string) {
    try {
      const data = await this.repo.findByAktivitasId(aktivitasId);
      return ok({ data });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}
