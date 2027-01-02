/**
 * Modul: Use case: UpdateAktivitas
 * Tanggung jawab: Operasi bisnis Update Aktivitas pada domain aktivitas.
 */

import { Aktivitas } from '../../entities/Aktivitas';
import { IAktivitasRepository, UpdateAktivitasDTO } from '../../repositories/IAktivitasRepository';
import { requireRkAktif } from '@/core/services/aktivitas-status-tautan';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface UpdateAktivitasRequest {
  id: string;
  data: UpdateAktivitasDTO;
  /** Aktor adalah ketua tim, jadi REVISI darinya berarti aktivitas dikembalikan saat review. */
  olehKetua?: boolean;
}

/** Status yang sudah diserahkan ke ketua; REVISI dari sini adalah pengembalian. */
const SUDAH_DISERAHKAN = ['REVIEW', 'REVIEWED', 'DONE'];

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

      // REVIEWED/REVISI adalah keputusan review; tanpa RK aktif tidak ada yang ditinjau (M2 §4.3).
      if (req.data.status === 'REVIEWED' || req.data.status === 'REVISI') {
        const rk = requireRkAktif(existing);
        if (rk.error) return err(rk.error);
      }

      // Mengisi Kegiatan/siklus hanya bermakna pada RK aktif (M2 §4.3); null atau nilai sama tidak mengubah apa pun.
      const fillsKegiatan =
        req.data.kegiatanId !== undefined &&
        req.data.kegiatanId !== null &&
        req.data.kegiatanId !== existing.kegiatanId;
      const fillsSiklus =
        req.data.siklusId !== undefined &&
        req.data.siklusId !== null &&
        req.data.siklusId !== existing.siklusId;
      if (fillsKegiatan || fillsSiklus) {
        const rk = requireRkAktif(existing);
        if (rk.error) return err(rk.error);
        if (fillsKegiatan) {
          const match = await this.repo.assertKegiatanProyekMatch(rk.rkAnggotaId, req.data.kegiatanId as string);
          if (!match) {
            return err(domainErrorFromMessage('Kegiatan harus berada di proyek yang sama dengan RK Anggota'));
          }
        }
      }

      if (req.data.code && req.data.code !== existing.code) {
        // Belum tertaut: kode unik per pemilik; tertaut: per RK + Kegiatan (perilaku lama).
        const dup = existing.rkAnggotaId
          ? await this.repo.codeExists(existing.rkAnggotaId, existing.kegiatanId, req.data.code, req.id)
          : existing.pegawaiId !== null &&
            (await this.repo.unlinkedCodeExists(existing.pegawaiId, req.data.code, req.id));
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
        updateData.autoAssessedAt = null;
      }

      const dikembalikan =
        req.olehKetua === true && newStatus === 'REVISI' && SUDAH_DISERAHKAN.includes(existing.status);
      const aktivitas = dikembalikan
        ? await this.repo.kembalikanUntukRevisi(req.id, updateData)
        : await this.repo.update(req.id, updateData);
      return ok({ aktivitas });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to update aktivitas'));
    }
  }
}
