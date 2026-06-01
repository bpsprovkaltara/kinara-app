/**
 * Modul: Use case: GetRKKetua
 * Tanggung jawab: Operasi bisnis Get RKKetua pada domain rk-ketua.
 */

import { RKKetua } from '../../entities/RKKetua';
import { IRKKetuaRepository } from '../../repositories/IRKKetuaRepository';

export interface GetRKKetuaRequest {
  id: string;
}

export interface GetRKKetuaResponse {
  success: boolean;
  rkKetua?: RKKetua;
  error?: string;
}

/** Use case: GetRKKetuaUseCase. */
export class GetRKKetuaUseCase {
  constructor(private rkKetuaRepository: IRKKetuaRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: GetRKKetuaRequest): Promise<GetRKKetuaResponse> {
    try {
      const rkKetua = await this.rkKetuaRepository.findById(request.id);
      if (!rkKetua) return { success: false, error: 'RK Ketua not found' };
      if (rkKetua.isDeleted) return { success: false, error: 'RK Ketua not found' };
      return { success: true, rkKetua };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Failed to get rk ketua' };
    }
  }
}
