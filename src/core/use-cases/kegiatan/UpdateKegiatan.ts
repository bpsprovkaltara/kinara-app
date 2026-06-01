/**
 * Modul: Use case: UpdateKegiatan
 * Tanggung jawab: Operasi bisnis Update Kegiatan pada domain kegiatan.
 */

import { Kegiatan } from '../../entities/Kegiatan';
import { IKegiatanRepository, UpdateKegiatanDTO } from '../../repositories/IKegiatanRepository';

export interface UpdateKegiatanRequest {
  id: string;
  data: UpdateKegiatanDTO;
}
export interface UpdateKegiatanResponse {
  success: boolean;
  kegiatan?: Kegiatan;
  error?: string;
}

/** Use case: UpdateKegiatanUseCase. */
export class UpdateKegiatanUseCase {
  constructor(private repo: IKegiatanRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: UpdateKegiatanRequest): Promise<UpdateKegiatanResponse> {
    try {
      const existing = await this.repo.findById(req.id);
      if (!existing || existing.isDeleted) {
        return { success: false, error: 'Kegiatan tidak ditemukan' };
      }
      if (req.data.code && req.data.code !== existing.code) {
        const dup = await this.repo.codeExists(existing.proyekId, req.data.code, req.id);
        if (dup) return { success: false, error: 'Kode kegiatan sudah dipakai di proyek ini' };
      }
      const kegiatan = await this.repo.update(req.id, req.data);
      return { success: true, kegiatan };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update kegiatan',
      };
    }
  }
}
