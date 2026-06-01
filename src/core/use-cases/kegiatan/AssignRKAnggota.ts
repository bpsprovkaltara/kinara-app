/**
 * Modul: Use case: AssignRKAnggota
 * Tanggung jawab: Operasi bisnis Assign RKAnggota pada domain kegiatan.
 */

import { IKegiatanRKAnggotaRepository } from '../../repositories/IKegiatanRKAnggotaRepository';
import { KegiatanRKAnggota } from '../../entities/KegiatanRKAnggota';

export interface AssignRKAnggotaRequest {
  kegiatanId: string;
  rkAnggotaIds: string[];
}
export interface AssignRKAnggotaResponse {
  success: boolean;
  data?: KegiatanRKAnggota[];
  error?: string;
}

/** Use case: AssignRKAnggotaUseCase. */
export class AssignRKAnggotaUseCase {
  constructor(private repo: IKegiatanRKAnggotaRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: AssignRKAnggotaRequest): Promise<AssignRKAnggotaResponse> {
    try {
      const data = await this.repo.assign(req);
      return { success: true, data };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to assign RK Anggota',
      };
    }
  }
}
