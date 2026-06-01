/**
 * Modul: Use case: UpdateAktivitas
 * Tanggung jawab: Operasi bisnis Update Aktivitas pada domain aktivitas.
 */

import { Aktivitas } from '../../entities/Aktivitas';
import { IAktivitasRepository, UpdateAktivitasDTO } from '../../repositories/IAktivitasRepository';

export interface UpdateAktivitasRequest {
  id: string;
  data: UpdateAktivitasDTO;
}
export interface UpdateAktivitasResponse {
  success: boolean;
  aktivitas?: Aktivitas;
  error?: string;
}

/** Use case: UpdateAktivitasUseCase. */
export class UpdateAktivitasUseCase {
  constructor(private repo: IAktivitasRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: UpdateAktivitasRequest): Promise<UpdateAktivitasResponse> {
    try {
      const existing = await this.repo.findById(req.id);
      if (!existing || existing.isDeleted) {
        return { success: false, error: 'Aktivitas tidak ditemukan' };
      }
      if (req.data.code && req.data.code !== existing.code) {
        const dup = await this.repo.codeExists(existing.rkAnggotaId, existing.kegiatanId, req.data.code, req.id);
        if (dup) return { success: false, error: 'Kode aktivitas sudah dipakai' };
      }

      // Auto-manage completedAt based on status transitions
      const newStatus = req.data.status ?? existing.status;
      let completedAt = req.data.completedAt;
      if (completedAt === undefined) {
        if (newStatus === 'DONE' && !existing.completedAt) {
          completedAt = new Date();
        } else if (newStatus !== 'DONE' && existing.completedAt) {
          completedAt = null;
        }
      }

      const aktivitas = await this.repo.update(req.id, { ...req.data, completedAt });
      return { success: true, aktivitas };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update aktivitas',
      };
    }
  }
}
