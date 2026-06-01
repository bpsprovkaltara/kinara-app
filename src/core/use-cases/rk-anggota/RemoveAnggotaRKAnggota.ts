/**
 * Modul: Use case: RemoveAnggotaRKAnggota
 * Tanggung jawab: Operasi bisnis Remove Anggota RKAnggota pada domain rk-anggota.
 */

import { IAnggotaRKAnggotaRepository } from '../../repositories/IAnggotaRKAnggotaRepository';

export interface RemoveAnggotaRKAnggotaRequest {
  rkAnggotaId: string;
  pegawaiId: string;
}

export interface RemoveAnggotaRKAnggotaResponse {
  success: boolean;
  error?: string;
}

/** Use case: RemoveAnggotaRKAnggotaUseCase. */
export class RemoveAnggotaRKAnggotaUseCase {
  constructor(private repo: IAnggotaRKAnggotaRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: RemoveAnggotaRKAnggotaRequest): Promise<RemoveAnggotaRKAnggotaResponse> {
    try {
      await this.repo.remove(req.rkAnggotaId, req.pegawaiId);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to remove anggota',
      };
    }
  }
}
