/**
 * Modul: Use case: CreateRKKetua
 * Tanggung jawab: Operasi bisnis Create RKKetua pada domain rk-ketua.
 */

import { RKKetua } from '../../entities/RKKetua';
import { IRKKetuaRepository, CreateRKKetuaDTO } from '../../repositories/IRKKetuaRepository';

export interface CreateRKKetuaRequest {
  ikuId: string;
  timId: string;
  code?: string;
  name: string;
  description?: string;
  status?: string;
  sortOrder?: number;
}

export interface CreateRKKetuaResponse {
  success: boolean;
  rkKetua?: RKKetua;
  error?: string;
}

/** Use case: CreateRKKetuaUseCase. */
export class CreateRKKetuaUseCase {
  constructor(private rkKetuaRepository: IRKKetuaRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: CreateRKKetuaRequest): Promise<CreateRKKetuaResponse> {
    try {
      // Only validate if code is provided (otherwise auto-generated in repo)
      if (request.code) {
        const codeExists = await this.rkKetuaRepository.codeExists(request.ikuId, request.code);
        if (codeExists) {
          return { success: false, error: 'RK Ketua code already exists in this IKU' };
        }
      }
      const rkKetua = await this.rkKetuaRepository.create(request);
      return { success: true, rkKetua };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Failed to create rk ketua' };
    }
  }
}
