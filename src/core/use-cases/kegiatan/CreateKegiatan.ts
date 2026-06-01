/**
 * Modul: Use case: CreateKegiatan
 * Tanggung jawab: Operasi bisnis Create Kegiatan pada domain kegiatan.
 */

import { Kegiatan } from '../../entities/Kegiatan';
import { IKegiatanRepository, CreateKegiatanDTO } from '../../repositories/IKegiatanRepository';

export interface CreateKegiatanRequest extends CreateKegiatanDTO {}

export interface CreateKegiatanResponse {
  success: boolean;
  kegiatan?: Kegiatan;
  error?: string;
}

/** Use case: CreateKegiatanUseCase. */
export class CreateKegiatanUseCase {
  constructor(private repo: IKegiatanRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: CreateKegiatanRequest): Promise<CreateKegiatanResponse> {
    try {
      if (req.code) {
        const exists = await this.repo.codeExists(req.proyekId, req.code);
        if (exists) {
          return { success: false, error: 'Kode kegiatan sudah dipakai di proyek ini' };
        }
      }
      const kegiatan = await this.repo.create(req);
      return { success: true, kegiatan };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create kegiatan',
      };
    }
  }
}
