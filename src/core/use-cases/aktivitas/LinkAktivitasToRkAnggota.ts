/**
 * Modul: Use case: LinkAktivitasToRkAnggota
 * Tanggung jawab: Menempel catatan belum tertaut, atau menautkan ulang catatan
 *   yang kartunya sudah diarsipkan, ke satu RK Anggota yang masih hidup.
 *
 * Pemilik, atau ketua tim yang masih mencakup pemilik, boleh menempel ke RK
 * pada tim yang ia ketuai. RK baru boleh berada di proyek lain. Status alur
 * RK (DRAFT–FINAL) tidak ikut diperiksa. Tempelan pertama tidak mengisi
 * kegiatan atau siklus. Tautan ulang mengosongkan keduanya. Catatan yang
 * sudah tertaut ke kartu hidup tidak dipindah.
 *
 * Catatan pada RK Utama di SKP boleh dipindah ke RK tim setelah pemilik
 * mengonfirmasi bahwa keduanya berpasangan (spec #223). RK Tambahan tidak punya
 * RK tim, jadi catatannya tetap di SKP.
 *
 * Usulan yang belum DISETUJUI dicatat disetujui pada saat tempelan. Tanpa itu
 * `isActiveTask()` bottom-up tetap false dan submit review tidak pernah lolos
 * setelah catatan tertaut.
 */

import type { IAktivitasRepository, UpdateAktivitasDTO } from '@/core/repositories/IAktivitasRepository';
import type { IRKAnggotaRepository } from '@/core/repositories/IRKAnggotaRepository';
import type { IAktivitasLinkAuthority } from '@/core/ports/AktivitasLinkAuthority';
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
    private authority: IAktivitasLinkAuthority,
  ) {}

  /** Menempelkan catatan belum tertaut, atau menautkan ulang catatan yang kartunya diarsipkan. */
  async execute(req: LinkAktivitasToRkRequest) {
    try {
      const aktivitas = await this.aktivitasRepo.findById(req.aktivitasId);
      if (!aktivitas || aktivitas.isDeleted) {
        return err(new NotFoundError('Aktivitas tidak ditemukan'));
      }
      if (!aktivitas.pegawaiId) {
        return err(new AuthorizationError('Hanya pemilik atau ketua tim yang dapat menempelkan catatan'));
      }
      const relink = aktivitas.statusTautan === 'PERLU_TAUTAN_ULANG';
      if (aktivitas.statusTautan === 'TERTAUT') {
        return err(new ConflictError('Catatan ini sudah tertaut'));
      }
      if (aktivitas.tautanRkSkp.some(({ rkSkp }) => rkSkp.jenis === 'TAMBAHAN')) {
        return err(new ConflictError('Catatan pada RK Tambahan tidak bisa dipindah ke RK tim'));
      }
      if (aktivitas.tautanRkSkp.some(({ rkSkp }) => rkSkp.rkAnggotaId !== req.rkAnggotaId)) {
        return err(
          new ConflictError(
            'Catatan ini tertaut ke RK di SKP Anda. Konfirmasi dulu pasangannya dengan RK tim itu di halaman SKP Saya.',
          ),
        );
      }

      const rk = await this.rkRepo.findByIdIncludingArchived(req.rkAnggotaId);
      if (!rk) return err(new NotFoundError('RK Anggota tidak ditemukan'));
      if (rk.isDeleted) return err(new ConflictError('RK Anggota sudah diarsipkan'));
      const listed = rk.anggota.some((anggota) => anggota.pegawaiId === aktivitas.pegawaiId);
      if (!listed) return err(new ConflictError('RK Anggota tidak mencantumkan pemilik catatan'));

      if (aktivitas.pegawaiId !== req.actorPegawaiId) {
        const allowed = await this.authority.ketuaMayLink(
          req.actorPegawaiId,
          aktivitas.pegawaiId,
          req.rkAnggotaId,
        );
        if (!allowed) {
          return err(new AuthorizationError('Hanya pemilik atau ketua tim yang dapat menempelkan catatan'));
        }
      }

      const taken = await this.aktivitasRepo.codeExists(req.rkAnggotaId, null, aktivitas.code, aktivitas.id);
      if (taken) return err(new ConflictError('Kode aktivitas sudah dipakai'));

      const data: UpdateAktivitasDTO = { rkAnggotaId: req.rkAnggotaId };
      if (relink) {
        data.kegiatanId = null;
        data.siklusId = null;
      }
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
