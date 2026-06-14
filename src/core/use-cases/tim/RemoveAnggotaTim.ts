/**
 * Modul: Use case: RemoveAnggotaTim
 * Tanggung jawab: Operasi bisnis Remove Anggota Tim pada domain tim.
 */

import { IAnggotaTimRepository } from "../../repositories/IAnggotaTimRepository";
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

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
      console.log("[RemoveAnggotaTimUseCase] Finding anggota:", request.id);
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

      console.log(
        "[RemoveAnggotaTimUseCase] Soft deleting anggota:",
        request.id,
      );
      await this.anggotaTimRepository.softDelete(request.id);

      console.log(
        "[RemoveAnggotaTimUseCase] Successfully removed anggota:",
        request.id,
      );
      return ok({});
    } catch (error) {
      console.error("[RemoveAnggotaTimUseCase] Error:", error);
      return err(unexpectedDomainError(error, "Failed to remove anggota tim"));
    }
  }
}
