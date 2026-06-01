/**
 * Modul: Use case: DeleteKegiatan
 * Tanggung jawab: Operasi bisnis Delete Kegiatan pada domain kegiatan.
 */

import { IKegiatanRepository } from '../../repositories/IKegiatanRepository';

export interface DeleteKegiatanRequest {
  id: string;
}
export interface DeleteKegiatanResponse {
  success: boolean;
  error?: string;
}

/** Use case: DeleteKegiatanUseCase. */
export class DeleteKegiatanUseCase {
  constructor(private repo: IKegiatanRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: DeleteKegiatanRequest): Promise<DeleteKegiatanResponse> {
    try {
      const existing = await this.repo.findById(req.id);
      if (!existing || existing.isDeleted) {
        return { success: false, error: 'Kegiatan tidak ditemukan' };
      }
      await this.repo.softDelete(req.id);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete kegiatan',
      };
    }
  }
}
