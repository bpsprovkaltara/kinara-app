/**
 * Use Case: Create UnitKerja
 *
 * Business logic for creating a new unit kerja.
 */

import { UnitKerja } from '../../entities/UnitKerja';
import { IUnitKerjaRepository, CreateUnitKerjaDTO } from '../../repositories/IUnitKerjaRepository';

export interface CreateUnitKerjaRequest {
  name: string;
  code: string;
  kepalaId?: string;
  sortOrder?: number;
  slug?: string;
  logo?: string;
  address?: string;
  phone?: string;
  email?: string;
  timezone?: string;
  createdById?: string;
}

export interface CreateUnitKerjaResponse {
  success: boolean;
  unitKerja?: UnitKerja;
  error?: string;
}

/** Use case: CreateUnitKerjaUseCase. */
export class CreateUnitKerjaUseCase {
  constructor(private repository: IUnitKerjaRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: CreateUnitKerjaRequest): Promise<CreateUnitKerjaResponse> {
    try {
      const codeExists = await this.repository.codeExists(request.code);
      if (codeExists) {
        return { success: false, error: 'Kode unit kerja sudah digunakan' };
      }

      const unitKerja = await this.repository.create({
        ...request,
        sortOrder: request.sortOrder || 65535,
      });

      return { success: true, unitKerja };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Gagal membuat unit kerja',
      };
    }
  }
}
