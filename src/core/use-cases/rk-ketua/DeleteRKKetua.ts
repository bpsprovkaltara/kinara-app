/**
 * Modul: Use case: DeleteRKKetua
 * Tanggung jawab: Operasi bisnis Delete RKKetua pada domain rk-ketua.
 */

import { IRKKetuaRepository } from '../../repositories/IRKKetuaRepository';

export interface DeleteRKKetuaRequest {
  id: string;
}

export interface DeleteRKKetuaResponse {
  success: boolean;
  error?: string;
}

/** Use case: DeleteRKKetuaUseCase. */
export class DeleteRKKetuaUseCase {
  constructor(private rkKetuaRepository: IRKKetuaRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: DeleteRKKetuaRequest): Promise<DeleteRKKetuaResponse> {
    try {
      const rkKetua = await this.rkKetuaRepository.findById(request.id);
      if (!rkKetua) return { success: false, error: 'RK Ketua not found' };
      if (rkKetua.isDeleted) return { success: false, error: 'RK Ketua is already deleted' };
      await this.rkKetuaRepository.softDelete(request.id);
      return { success: true };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Failed to delete rk ketua' };
    }
  }
}
