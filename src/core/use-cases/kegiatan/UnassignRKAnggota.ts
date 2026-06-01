/**
 * Modul: Use case: UnassignRKAnggota
 * Tanggung jawab: Operasi bisnis Unassign RKAnggota pada domain kegiatan.
 */

import { IKegiatanRKAnggotaRepository } from '../../repositories/IKegiatanRKAnggotaRepository';

export interface UnassignRKAnggotaRequest {
  kegiatanId: string;
  rkAnggotaId: string;
}
export interface UnassignRKAnggotaResponse {
  success: boolean;
  error?: string;
}

/** Use case: UnassignRKAnggotaUseCase. */
export class UnassignRKAnggotaUseCase {
  constructor(private repo: IKegiatanRKAnggotaRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: UnassignRKAnggotaRequest): Promise<UnassignRKAnggotaResponse> {
    try {
      await this.repo.unassign(req.kegiatanId, req.rkAnggotaId);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to unassign RK Anggota',
      };
    }
  }
}
