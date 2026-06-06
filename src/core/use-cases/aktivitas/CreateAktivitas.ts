/**
 * Modul: Use case: CreateAktivitas
 * Tanggung jawab: Operasi bisnis Create Aktivitas pada domain aktivitas.
 */

import { Aktivitas } from '../../entities/Aktivitas';
import {
  IAktivitasRepository,
  CreateAktivitasDTO,
} from '../../repositories/IAktivitasRepository';

export interface CreateAktivitasRequest extends CreateAktivitasDTO {}

export interface CreateAktivitasResponse {
  success: boolean;
  aktivitas?: Aktivitas;
  error?: string;
}

/** Use case: CreateAktivitasUseCase. */
export class CreateAktivitasUseCase {
  constructor(private repo: IAktivitasRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: CreateAktivitasRequest): Promise<CreateAktivitasResponse> {
    try {
      if (req.status === 'DONE' || req.status === 'REVIEW') {
        return {
          success: false,
          error: 'Aktivitas tidak dapat dibuat langsung dengan status DONE atau REVIEW',
        };
      }

      if (req.kegiatanId) {
        const match = await this.repo.assertKegiatanProyekMatch(
          req.rkAnggotaId,
          req.kegiatanId,
        );
        if (!match) {
          return {
            success: false,
            error: 'Kegiatan harus berada di proyek yang sama dengan RK Anggota',
          };
        }
      }
      if (req.code) {
        const exists = await this.repo.codeExists(
          req.rkAnggotaId,
          req.kegiatanId,
          req.code,
        );
        if (exists) {
          return { success: false, error: 'Kode aktivitas sudah dipakai' };
        }
      }
      const aktivitas = await this.repo.create(req);
      return { success: true, aktivitas };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create aktivitas',
      };
    }
  }
}
