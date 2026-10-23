/**
 * Modul: Use case: ProposeAktivitas
 * Tanggung jawab: Operasi bisnis Propose Aktivitas pada domain aktivitas.
 */

import { IAktivitasRepository, CreateAktivitasDTO } from '@/core/repositories/IAktivitasRepository';
import { err, ok } from '@/shared-kernel/result';
import { ValidationError, domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';
import { PESAN_BELUM_TERTAUT } from '@/core/services/aktivitas-status-tautan';

/** Use case: ProposeAktivitasUseCase. */
export class ProposeAktivitasUseCase {
  constructor(private repo: IAktivitasRepository) {}
  /** Menjalankan logika use case. */
  async execute(data: CreateAktivitasDTO) {
    try {
      // Usulan selalu menuntut RK (M2 §5.1); catatan tanpa RK dibuat lewat CreateAktivitas.
      if (!data.rkAnggotaId) return err(new ValidationError(PESAN_BELUM_TERTAUT));
      if (data.kegiatanId) {
        const ok = await this.repo.assertKegiatanProyekMatch(data.rkAnggotaId, data.kegiatanId);
        if (!ok) return err(domainErrorFromMessage('Kegiatan tidak sesuai proyek RK Anggota'));
      }
      const aktivitas = await this.repo.create({
        ...data,
        origin: 'BOTTOM_UP',
        approvalStatus: 'USULAN',
        status: 'TODO',
      });
      return ok({ aktivitas });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }
}
