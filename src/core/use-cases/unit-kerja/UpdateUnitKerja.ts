/**
 * Use Case: Update UnitKerja
 *
 * Business logic for updating a unit kerja.
 */

import { UnitKerja } from '../../entities/UnitKerja';
import { IUnitKerjaRepository, UpdateUnitKerjaDTO } from '../../repositories/IUnitKerjaRepository';

export interface UpdateUnitKerjaRequest {
  id: string;
  data: UpdateUnitKerjaDTO;
}

export interface UpdateUnitKerjaResponse {
  success: boolean;
  unitKerja?: UnitKerja;
  error?: string;
}

/** Use case: UpdateUnitKerjaUseCase. */
export class UpdateUnitKerjaUseCase {
  constructor(private repository: IUnitKerjaRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: UpdateUnitKerjaRequest): Promise<UpdateUnitKerjaResponse> {
    try {
      const existing = await this.repository.findById(request.id);
      if (!existing) {
        return { success: false, error: 'Unit kerja tidak ditemukan' };
      }

      if (existing.isDeleted) {
        return { success: false, error: 'Tidak dapat mengubah unit kerja yang sudah dihapus' };
      }

      if (request.data.code && request.data.code !== existing.code) {
        const codeExists = await this.repository.codeExists(
          request.data.code,
          request.id
        );
        if (codeExists) {
          return { success: false, error: 'Kode unit kerja sudah digunakan' };
        }
      }

      const unitKerja = await this.repository.update(request.id, request.data);
      return { success: true, unitKerja };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Gagal mengubah unit kerja',
      };
    }
  }
}
