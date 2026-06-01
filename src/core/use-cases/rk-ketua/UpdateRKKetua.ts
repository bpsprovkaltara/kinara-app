/**
 * Modul: Use case: UpdateRKKetua
 * Tanggung jawab: Operasi bisnis Update RKKetua pada domain rk-ketua.
 */

import { RKKetua } from '../../entities/RKKetua';
import { IRKKetuaRepository, UpdateRKKetuaDTO } from '../../repositories/IRKKetuaRepository';

export interface UpdateRKKetuaRequest {
  id: string;
  data: UpdateRKKetuaDTO;
}

export interface UpdateRKKetuaResponse {
  success: boolean;
  rkKetua?: RKKetua;
  error?: string;
}

/** Use case: UpdateRKKetuaUseCase. */
export class UpdateRKKetuaUseCase {
  constructor(private rkKetuaRepository: IRKKetuaRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: UpdateRKKetuaRequest): Promise<UpdateRKKetuaResponse> {
    try {
      const existing = await this.rkKetuaRepository.findById(request.id);
      if (!existing) return { success: false, error: 'RK Ketua not found' };
      if (existing.isDeleted) return { success: false, error: 'Cannot update deleted rk ketua' };

      // Validate code uniqueness if code is being changed
      if (request.data.code && request.data.code !== existing.code) {
        const codeExists = await this.rkKetuaRepository.codeExists(
          existing.ikuId,
          request.data.code,
          request.id
        );

        if (codeExists) {
          return { success: false, error: 'RK Ketua code already exists' };
        }
      }

      const rkKetua = await this.rkKetuaRepository.update(request.id, request.data);
      return { success: true, rkKetua };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Failed to update rk ketua' };
    }
  }
}
