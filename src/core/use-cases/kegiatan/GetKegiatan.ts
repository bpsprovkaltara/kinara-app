/**
 * Modul: Use case: GetKegiatan
 * Tanggung jawab: Operasi bisnis Get Kegiatan pada domain kegiatan.
 */

import { Kegiatan } from '../../entities/Kegiatan';
import { IKegiatanRepository } from '../../repositories/IKegiatanRepository';

export interface GetKegiatanRequest {
  id: string;
}
export interface GetKegiatanResponse {
  success: boolean;
  kegiatan?: Kegiatan;
  error?: string;
}

/** Use case: GetKegiatanUseCase. */
export class GetKegiatanUseCase {
  constructor(private repo: IKegiatanRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: GetKegiatanRequest): Promise<GetKegiatanResponse> {
    try {
      const kegiatan = await this.repo.findById(req.id);
      if (!kegiatan || kegiatan.isDeleted) {
        return { success: false, error: 'Kegiatan tidak ditemukan' };
      }
      return { success: true, kegiatan };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get kegiatan',
      };
    }
  }
}
