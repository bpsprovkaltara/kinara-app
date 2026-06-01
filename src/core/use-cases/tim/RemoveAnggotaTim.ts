/**
 * Modul: Use case: RemoveAnggotaTim
 * Tanggung jawab: Operasi bisnis Remove Anggota Tim pada domain tim.
 */

import { IAnggotaTimRepository } from "../../repositories/IAnggotaTimRepository";

export interface RemoveAnggotaTimRequest {
  id: string;
}

export interface RemoveAnggotaTimResponse {
  success: boolean;
  error?: string;
}

/** Use case: RemoveAnggotaTimUseCase. */
export class RemoveAnggotaTimUseCase {
  constructor(private anggotaTimRepository: IAnggotaTimRepository) {}

  /** Menjalankan logika use case. */
  async execute(
    request: RemoveAnggotaTimRequest,
  ): Promise<RemoveAnggotaTimResponse> {
    try {
      console.log("[RemoveAnggotaTimUseCase] Finding anggota:", request.id);
      const anggotaTim = await this.anggotaTimRepository.findById(request.id);

      if (!anggotaTim) {
        console.error(
          "[RemoveAnggotaTimUseCase] Anggota not found:",
          request.id,
        );
        return { success: false, error: "Anggota tim not found" };
      }

      if (anggotaTim.isDeleted) {
        console.error(
          "[RemoveAnggotaTimUseCase] Anggota already deleted:",
          request.id,
        );
        return { success: false, error: "Anggota tim is already deleted" };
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
      return { success: true };
    } catch (error) {
      console.error("[RemoveAnggotaTimUseCase] Error:", error);
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to remove anggota tim",
      };
    }
  }
}
