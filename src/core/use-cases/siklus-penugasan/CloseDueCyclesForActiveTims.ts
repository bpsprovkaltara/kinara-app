/**
 * Modul: Use case: CloseDueCyclesForActiveTims
 * Tanggung jawab: Tutup siklus yang endDate-nya lewat (kalender WITA); auto-assess + carry-over.
 * Dependency di-inject — tidak menginstansiasi Prisma* di dalam execute.
 *
 * Termasuk siklus DRAFT yang tak pernah dirilis. Penutupan bisa membuat siklus
 * minggu berikutnya yang juga sudah lewat (tim lama tidak aktif di aplikasi),
 * jadi pencarian diulang sampai tidak ada lagi, dengan batas putaran.
 */

import type { ISiklusPenugasanRepository } from '@/core/repositories/ISiklusPenugasanRepository';
import type { IAktivitasRepository } from '@/core/repositories/IAktivitasRepository';
import type { ILaporanBulananRepository } from '@/core/repositories/ILaporanBulananRepository';
import { CloseEndedCycleUseCase } from './CloseEndedCycle';
import { witaCalendarDate } from '@/shared/utils/siklus-dates';
import { ok } from '@/shared-kernel/result';

/** Batas putaran pencarian ulang dalam satu kali jalan. */
export const MAX_CLOSE_PASSES = 8;

/** Use case: CloseDueCyclesForActiveTimsUseCase. */
export class CloseDueCyclesForActiveTimsUseCase {
  constructor(
    private readonly siklusRepo: ISiklusPenugasanRepository,
    private readonly aktivitasRepo: IAktivitasRepository,
    private readonly laporanRepo: ILaporanBulananRepository,
    /** Opsional: PrismaClient untuk GenerateLaporan di CloseSiklus — diisi composition. */
    private readonly prismaForLaporan?: unknown,
  ) {}

  /** Menjalankan logika use case. `now` adalah instant; tanggal hari ini dibaca dalam WITA. */
  async execute(now = new Date(), jenis?: 'MINGGUAN' | 'BULANAN') {
    const step = new CloseEndedCycleUseCase(
      this.siklusRepo,
      this.aktivitasRepo,
      this.laporanRepo,
      this.prismaForLaporan,
    );
    const today = witaCalendarDate(now);

    const attempted = new Set<string>();
    const closed: string[] = [];
    const errors: Array<{ id: string; error: string }> = [];
    let totalAutoAssessed = 0;

    for (let pass = 0; pass < MAX_CLOSE_PASSES; pass++) {
      let endedCycles = await this.siklusRepo.findEndedOpenCycles(today);
      endedCycles = endedCycles.filter(
        (s) => !attempted.has(s.id) && (!jenis || s.jenis === jenis),
      );
      if (endedCycles.length === 0) break;

      for (const siklus of endedCycles) {
        attempted.add(siklus.id);
        const result = await step.execute(siklus, now);
        totalAutoAssessed += result.autoAssessed;
        if (result.closed) {
          closed.push(siklus.id);
        } else {
          errors.push({ id: siklus.id, error: result.error ?? 'Unknown error' });
        }
      }
    }

    return ok({ total: attempted.size, closed: closed.length, totalAutoAssessed, errors });
  }
}
