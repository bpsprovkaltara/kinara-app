/**
 * Modul: Use case: UpdateRKAnggota
 * Tanggung jawab: Operasi bisnis Update RKAnggota pada domain rk-anggota.
 */

import { RKAnggota } from '../../entities/RKAnggota';
import { IRKAnggotaRepository, UpdateRKAnggotaDTO } from '../../repositories/IRKAnggotaRepository';

export interface UpdateRKAnggotaRequest {
  id: string;
  data: UpdateRKAnggotaDTO;
}

export interface UpdateRKAnggotaResponse {
  success: boolean;
  rkAnggota?: RKAnggota;
  error?: string;
}

/** Use case: UpdateRKAnggotaUseCase. */
export class UpdateRKAnggotaUseCase {
  constructor(private rkAnggotaRepository: IRKAnggotaRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: UpdateRKAnggotaRequest): Promise<UpdateRKAnggotaResponse> {
    try {
      const existing = await this.rkAnggotaRepository.findById(request.id);
      if (!existing) return { success: false, error: 'RK Anggota not found' };
      if (existing.isDeleted) return { success: false, error: 'Cannot update deleted rk anggota' };

      // Validate code uniqueness if code is being changed
      if (request.data.code && request.data.code !== existing.code) {
        const codeExists = await this.rkAnggotaRepository.codeExists(
          existing.proyekId,
          request.data.code,
          request.id
        );

        if (codeExists) {
          return { success: false, error: 'RK Anggota code already exists' };
        }
      }

      const rkAnggota = await this.rkAnggotaRepository.update(request.id, request.data);
      return { success: true, rkAnggota };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update rk anggota',
      };
    }
  }
}
