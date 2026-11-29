/**
 * Modul: Use case: LinkAktivitasToRkAnggota
 * Tanggung jawab: Tempelan pertama catatan belum tertaut ke satu RK Anggota
 *   yang masih hidup dan mencantumkan pemiliknya.
 *
 * Hanya pemilik. Ketua merapikan catatan anggota dan tautan ulang setelah
 * kartu diarsipkan ada di tiket terpisah. Status alur RK (DRAFT–FINAL) tidak
 * ikut diperiksa. Kegiatan dan siklus tidak diisi di sini.
 *
 * Usulan yang belum DISETUJUI dicatat disetujui pada saat tempelan. Tanpa itu
 * `isActiveTask()` bottom-up tetap false dan submit review tidak pernah lolos
 * setelah catatan tertaut.
 */

import type { IAktivitasRepository, UpdateAktivitasDTO } from '@/core/repositories/IAktivitasRepository';
import type { IRKAnggotaRepository } from '@/core/repositories/IRKAnggotaRepository';
import {
  AuthorizationError,
  ConflictError,
  NotFoundError,
  unexpectedDomainError,
} from '@/core/errors/domain-error';
import { err, ok } from '@/shared-kernel/result';

export interface LinkAktivitasToRkRequest {
  aktivitasId: string;
  rkAnggotaId: string;
  actorPegawaiId: string;
}

/** Use case: LinkAktivitasToRkAnggotaUseCase. */
export class LinkAktivitasToRkAnggotaUseCase {
  constructor(
    private aktivitasRepo: IAktivitasRepository,
    private rkRepo: IRKAnggotaRepository,
  ) {}

  /** Menempelkan catatan belum tertaut milik aktor ke RK yang diminta. */
  async execute(req: LinkAktivitasToRkRequest) {
    try {
      const aktivitas = await this.aktivitasRepo.findById(req.aktivitasId);
      if (!aktivitas || aktivitas.isDeleted) {
        return err(new NotFoundError('Aktivitas tidak ditemukan'));
      }
      if (!aktivitas.pegawaiId || aktivitas.pegawaiId !== req.actorPegawaiId) {
        return err(new AuthorizationError('Hanya pemilik yang dapat menempelkan catatan'));
      }
      if (aktivitas.statusTautan !== 'BELUM_TERTAUT') {
        return err(new ConflictError('Catatan ini tidak dalam keadaan belum tertaut'));
      }

      const rk = await this.rkRepo.findByIdIncludingArchived(req.rkAnggotaId);
      if (!rk) return err(new NotFoundError('RK Anggota tidak ditemukan'));
      if (rk.isDeleted) return err(new ConflictError('RK Anggota sudah diarsipkan'));
      const listed = rk.anggota.some((anggota) => anggota.pegawaiId === aktivitas.pegawaiId);
      if (!listed) return err(new ConflictError('RK Anggota tidak mencantumkan pemilik catatan'));

      const taken = await this.aktivitasRepo.codeExists(req.rkAnggotaId, null, aktivitas.code, aktivitas.id);
      if (taken) return err(new ConflictError('Kode aktivitas sudah dipakai'));

      const data: UpdateAktivitasDTO = { rkAnggotaId: req.rkAnggotaId };
      if (aktivitas.approvalStatus !== 'DISETUJUI') {
        data.approvalStatus = 'DISETUJUI';
        data.approvedById = req.actorPegawaiId;
        data.approvedAt = new Date();
      }

      const updated = await this.aktivitasRepo.update(aktivitas.id, data);
      return ok({ aktivitas: updated });
    } catch (error) {
      return err(unexpectedDomainError(error, 'Gagal menempelkan catatan'));
    }
  }
}
