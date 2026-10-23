/**
 * Modul: Use case: CreateAktivitas
 * Tanggung jawab: Operasi bisnis Create Aktivitas pada domain aktivitas,
 *   termasuk aktivitas belum tertaut ke RK (catatan draf, M2).
 */

import {
  IAktivitasRepository,
  CreateAktivitasDTO,
} from '../../repositories/IAktivitasRepository';
import { err, ok } from '@/shared-kernel/result';
import {
  ConflictError,
  ValidationError,
  domainErrorFromMessage,
  unexpectedDomainError,
} from '@/core/errors/domain-error';
import { PESAN_BELUM_TERTAUT } from '@/core/services/aktivitas-status-tautan';

export interface CreateAktivitasRequest extends CreateAktivitasDTO {}

/** Use case: CreateAktivitasUseCase. */
export class CreateAktivitasUseCase {
  constructor(private repo: IAktivitasRepository) {}

  /** Menjalankan logika use case. */
  async execute(req: CreateAktivitasRequest) {
    try {
      if (req.status === 'DONE' || req.status === 'REVIEW') {
        return err(domainErrorFromMessage('Aktivitas tidak dapat dibuat langsung dengan status DONE atau REVIEW'));
      }

      if (!req.rkAnggotaId) return await this.createUnlinked(req);
      const rkAnggotaId = req.rkAnggotaId;

      if (req.kegiatanId) {
        const match = await this.repo.assertKegiatanProyekMatch(rkAnggotaId, req.kegiatanId);
        if (!match) {
          return err(domainErrorFromMessage('Kegiatan harus berada di proyek yang sama dengan RK Anggota'));
        }
      }
      if (req.code) {
        const exists = await this.repo.codeExists(rkAnggotaId, req.kegiatanId, req.code);
        if (exists) {
          return err(domainErrorFromMessage('Kode aktivitas sudah dipakai'));
        }
      }
      const aktivitas = await this.repo.create(req);
      return ok({ aktivitas });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Failed to create aktivitas'));
    }
  }

  /**
   * Aktivitas belum tertaut (M2 §3.3): catatan draf milik `pegawaiId`, tanpa
   * Kegiatan/siklus, origin BOTTOM_UP tanpa status usulan (bukan ProposeAktivitas).
   */
  private async createUnlinked(req: CreateAktivitasRequest) {
    if (!req.pegawaiId) {
      return err(new ValidationError('Pemilik aktivitas wajib diisi untuk aktivitas belum tertaut'));
    }
    if (req.kegiatanId || req.siklusId) return err(new ValidationError(PESAN_BELUM_TERTAUT));
    if (req.code && (await this.repo.unlinkedCodeExists(req.pegawaiId, req.code))) {
      return err(new ConflictError('Kode aktivitas sudah dipakai'));
    }
    const aktivitas = await this.repo.create({
      ...req,
      rkAnggotaId: null,
      kegiatanId: null,
      siklusId: null,
      origin: 'BOTTOM_UP',
      approvalStatus: null,
    });
    return ok({ aktivitas });
  }
}
