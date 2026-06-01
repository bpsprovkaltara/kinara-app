/**
 * Modul: Use case: AddAnggotaRKAnggota
 * Tanggung jawab: Operasi bisnis Add Anggota RKAnggota pada domain rk-anggota.
 */

import { IAnggotaRKAnggotaRepository } from '../../repositories/IAnggotaRKAnggotaRepository';
import { AnggotaRKAnggota } from '../../entities/AnggotaRKAnggota';

export interface AddAnggotaRKAnggotaRequest {
  rkAnggotaId: string;
  pegawaiIds: string[];
}

export interface AddAnggotaRKAnggotaResponse {
  success: boolean;
  anggota?: AnggotaRKAnggota[];
  error?: string;
}

/** Use case: AddAnggotaRKAnggotaUseCase. */
export class AddAnggotaRKAnggotaUseCase {
  constructor(private repo: IAnggotaRKAnggotaRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: AddAnggotaRKAnggotaRequest): Promise<AddAnggotaRKAnggotaResponse> {
    try {
      const anggota = await this.repo.add(req);
      return { success: true, anggota };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to add anggota',
      };
    }
  }
}
