/**
 * Modul: Use case: UpdateAktivitas
 * Tanggung jawab: Operasi bisnis Update Aktivitas pada domain aktivitas.
 */

import { Aktivitas } from '../../entities/Aktivitas';
import { IAktivitasRepository, UpdateAktivitasDTO } from '../../repositories/IAktivitasRepository';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface UpdateAktivitasRequest {
  id: string;
  data: UpdateAktivitasDTO;
}

/** Use case: UpdateAktivitasUseCase. */
export class UpdateAktivitasUseCase {
  constructor(private repo: IAktivitasRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: UpdateAktivitasRequest) {
    try {
      const existing = await this.repo.findById(req.id);
      if (!existing || existing.isDeleted) {
        return err(domainErrorFromMessage('Aktivitas tidak ditemukan'));
      }

      if (req.data.status === 'DONE') {
        return err(domainErrorFromMessage('Gunakan endpoint verifikasi untuk menyelesaikan aktivitas'));
      }
      if (req.data.status === 'REVIEW') {
        return err(domainErrorFromMessage('Gunakan endpoint submit review untuk mengajukan aktivitas'));
      }

      if (
        req.data.kegiatanId !== undefined &&
        req.data.kegiatanId !== null &&
        req.data.kegiatanId !== existing.kegiatanId
      ) {
        const match = await this.repo.assertKegiatanProyekMatch(
          existing.rkAnggotaId,
          req.data.kegiatanId,
        );
        if (!match) {
          return err(domainErrorFromMessage('Kegiatan harus berada di proyek yang sama dengan RK Anggota'));
        }
      }

      if (req.data.code && req.data.code !== existing.code) {
        const dup = await this.repo.codeExists(existing.rkAnggotaId, existing.kegiatanId, req.data.code, req.id);
        if (dup) return err(domainErrorFromMessage('Kode aktivitas sudah dipakai'));
      }

      // Auto-manage completedAt based on status transitions
      const newStatus = req.data.status ?? existing.status;
      const updateData: UpdateAktivitasDTO = { ...req.data };
      if (updateData.completedAt === undefined) {
        if (newStatus === 'DONE' && !existing.completedAt) {
          updateData.completedAt = new Date();
        } else if (newStatus !== 'DONE' && existing.completedAt) {
          updateData.completedAt = null;
        }
      }
      if (newStatus !== 'DONE' && existing.status === 'DONE') {
        updateData.completedAt = null;
        updateData.rentangNilai = null;
        updateData.dinilaiById = null;
        updateData.dinilaiAt = null;
      }

      const aktivitas = await this.repo.update(req.id, updateData);
      return ok({ aktivitas });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to update aktivitas'));
    }
  }
}
