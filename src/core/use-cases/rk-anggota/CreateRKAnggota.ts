/**
 * Modul: Use case: CreateRKAnggota
 * Tanggung jawab: Operasi bisnis Create RKAnggota pada domain rk-anggota.
 */

import { RKAnggota } from '../../entities/RKAnggota';
import { IRKAnggotaRepository, CreateRKAnggotaDTO } from '../../repositories/IRKAnggotaRepository';

export interface CreateRKAnggotaRequest {
  proyekId: string;
  pegawaiIds: string[];
  code?: string;
  name: string;
  description?: string;
  status?: string;
  sortOrder?: number;
}

export interface CreateRKAnggotaResponse {
  success: boolean;
  rkAnggota?: RKAnggota;
  error?: string;
}

/** Use case: CreateRKAnggotaUseCase. */
export class CreateRKAnggotaUseCase {
  constructor(private rkAnggotaRepository: IRKAnggotaRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: CreateRKAnggotaRequest): Promise<CreateRKAnggotaResponse> {
    try {
      // Only validate if code is provided (otherwise auto-generated in repo)
      if (request.code) {
        const codeExists = await this.rkAnggotaRepository.codeExists(
          request.proyekId,
          request.code
        );
        if (codeExists) {
          return {
            success: false,
            error: 'RK Anggota code already exists in this Proyek',
          };
        }
      }
      const rkAnggota = await this.rkAnggotaRepository.create(request);
      return { success: true, rkAnggota };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create rk anggota',
      };
    }
  }
}
