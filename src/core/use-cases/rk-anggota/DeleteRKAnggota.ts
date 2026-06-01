/**
 * Modul: Use case: DeleteRKAnggota
 * Tanggung jawab: Operasi bisnis Delete RKAnggota pada domain rk-anggota.
 */

import { IRKAnggotaRepository } from '../../repositories/IRKAnggotaRepository';

export interface DeleteRKAnggotaRequest {
  id: string;
}

export interface DeleteRKAnggotaResponse {
  success: boolean;
  error?: string;
}

/** Use case: DeleteRKAnggotaUseCase. */
export class DeleteRKAnggotaUseCase {
  constructor(private rkAnggotaRepository: IRKAnggotaRepository) {}

  /** Menjalankan logika use case. */
  async execute(request: DeleteRKAnggotaRequest): Promise<DeleteRKAnggotaResponse> {
    try {
      const rkAnggota = await this.rkAnggotaRepository.findById(request.id);
      if (!rkAnggota) return { success: false, error: 'RK Anggota not found' };
      if (rkAnggota.isDeleted) return { success: false, error: 'RK Anggota is already deleted' };
      await this.rkAnggotaRepository.softDelete(request.id);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete rk anggota',
      };
    }
  }
}
