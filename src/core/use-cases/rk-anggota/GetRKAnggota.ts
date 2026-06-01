/**
 * Modul: Use case: GetRKAnggota
 * Tanggung jawab: Operasi bisnis Get RKAnggota pada domain rk-anggota.
 */

import { RKAnggota } from '../../entities/RKAnggota';
import { IRKAnggotaRepository } from '../../repositories/IRKAnggotaRepository';

export interface GetRKAnggotaRequest {
  id: string;
}

export interface GetRKAnggotaResponse {
  success: boolean;
  rkAnggota?: RKAnggota;
  error?: string;
}

/** Use case: GetRKAnggotaUseCase. */
export class GetRKAnggotaUseCase {
  constructor(private rkAnggotaRepository: IRKAnggotaRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: GetRKAnggotaRequest): Promise<GetRKAnggotaResponse> {
    try {
      const rkAnggota = await this.rkAnggotaRepository.findById(request.id);
      if (!rkAnggota) return { success: false, error: 'RK Anggota not found' };
      if (rkAnggota.isDeleted) return { success: false, error: 'RK Anggota not found' };
      return { success: true, rkAnggota };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get rk anggota',
      };
    }
  }
}
