/**
 * Modul: Use case: RemoveAnggotaTim
 * Tanggung jawab: Operasi bisnis Remove Anggota Tim pada domain tim.
 */

import { IAnggotaTimRepository } from "../../repositories/IAnggotaTimRepository";
import { err, ok } from '@/shared-kernel/result';
import { DomainError, domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface RemoveAnggotaTimRequest {
  id: string;
}


/** Use case: RemoveAnggotaTimUseCase. */
export class RemoveAnggotaTimUseCase {
  constructor(private anggotaTimRepository: IAnggotaTimRepository) {}

  /** Menjalankan logika use case. */
  async execute(
    request: RemoveAnggotaTimRequest,
  ) {
    try {
      const anggotaTim = await this.anggotaTimRepository.findById(request.id);

      if (!anggotaTim) {
        console.error(
          "[RemoveAnggotaTimUseCase] Anggota not found:",
          request.id,
        );
        return err(domainErrorFromMessage("Anggota tim not found"));
      }

      if (anggotaTim.isDeleted) {
        console.error(
          "[RemoveAnggotaTimUseCase] Anggota already deleted:",
          request.id,
        );
        return err(domainErrorFromMessage("Anggota tim is already deleted"));
      }

      await this.anggotaTimRepository.softDelete(request.id);

      return ok({});
    } catch (error) {
      console.error("[RemoveAnggotaTimUseCase] Error:", error);
      // Repository menolak tim terhapus/sedang dihapus dengan NotFoundError (issue #58) —
      // pertahankan kodenya agar boundary HTTP memetakan 404, bukan 500.
      if (error instanceof DomainError) return err(error);
      return err(unexpectedDomainError(error, "Failed to remove anggota tim"));
    }
  }
}
