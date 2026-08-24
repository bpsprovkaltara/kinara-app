/**
 * Modul: Use case: ReleaseDueScheduledCycles
 * Tanggung jawab: Rilis semua siklus DRAFT yang jadwal rilisnya (scheduledReleaseAt)
 *   sudah tiba. Dipanggil oleh cron harian; idempoten — siklus yang sudah DIRILIS
 *   tidak diproses ulang.
 *
 * Relasi dengan use case lain:
 *   - Reuse `ReleaseSiklusPenugasanUseCase` untuk masing-masing siklus.
 *   - Rilis sistem menyimpan `releasedById = null` agar tidak melanggar FK Pegawai.
 */

import type { ISiklusPenugasanRepository } from '@/core/repositories/ISiklusPenugasanRepository';
import { ReleaseSiklusPenugasanUseCase } from './ReleaseSiklusPenugasan';
import { err, ok } from '@/shared-kernel/result';

/** Use case: ReleaseDueScheduledCyclesUseCase. */
export class ReleaseDueScheduledCyclesUseCase {
  constructor(private repo: ISiklusPenugasanRepository) {}

  /** Menjalankan logika use case. */
  async execute(now = new Date()) {
    // Ambil semua siklus yang jadwal rilisnya sudah lewat
    const due = await this.repo.findDueScheduled(now);

    const released: string[] = [];
    const errors: Array<{ id: string; error: string }> = [];

    const releaseUseCase = new ReleaseSiklusPenugasanUseCase(this.repo);

    for (const siklus of due) {
      // Rilis otomatis tidak memiliki aktor Pegawai nyata.
      const result = await releaseUseCase.execute(siklus.id, null);
      if (result.ok && result.value.transitioned) {
        released.push(siklus.id);
      } else if (!result.ok) {
        errors.push({ id: siklus.id, error: result.error.message ?? 'Unknown error' });
      }
    }

    return ok({ total: due.length, released: released.length, releasedIds: released, errors });
  }
}
