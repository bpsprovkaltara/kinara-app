/**
 * Modul: Use case: CloseDueCyclesForActiveTims
 * Tanggung jawab: Tutup siklus yang endDate-nya lewat; auto-assess + carry-over.
 * Dependency di-inject — tidak menginstansiasi Prisma* di dalam execute.
 */

import type { ISiklusPenugasanRepository } from '@/core/repositories/ISiklusPenugasanRepository';
import type { IAktivitasRepository } from '@/core/repositories/IAktivitasRepository';
import type { ILaporanBulananRepository } from '@/core/repositories/ILaporanBulananRepository';
import { CloseSiklusPenugasanUseCase } from './CloseSiklusPenugasan';
import { CreateSiklusPenugasanUseCase } from './CreateSiklusPenugasan';
import { AutoAssessSiklusAktivitasUseCase } from '@/core/use-cases/aktivitas/AutoAssessSiklusAktivitas';
import { getWeekBounds, addDays } from '@/shared/utils/siklus-dates';
import { ok } from '@/shared-kernel/result';

/** Use case: CloseDueCyclesForActiveTimsUseCase. */
export class CloseDueCyclesForActiveTimsUseCase {
  constructor(
    private readonly siklusRepo: ISiklusPenugasanRepository,
    private readonly aktivitasRepo: IAktivitasRepository,
    private readonly laporanRepo: ILaporanBulananRepository,
    /** Opsional: PrismaClient untuk GenerateLaporan di CloseSiklus — diisi composition. */
    private readonly prismaForLaporan?: unknown,
  ) {}

  /** Menjalankan logika use case. */
  async execute(today = new Date(), jenis?: 'MINGGUAN' | 'BULANAN') {
    const closeUseCase = new CloseSiklusPenugasanUseCase(
      this.siklusRepo,
      this.aktivitasRepo,
      this.laporanRepo,
      this.prismaForLaporan as ConstructorParameters<typeof CloseSiklusPenugasanUseCase>[3],
    );
    const createUseCase = new CreateSiklusPenugasanUseCase(this.siklusRepo);
    const autoAssessUseCase = new AutoAssessSiklusAktivitasUseCase(this.aktivitasRepo);

    let endedCycles = await this.siklusRepo.findEndedOpenCycles(today);
    if (jenis) {
      endedCycles = endedCycles.filter((s) => s.jenis === jenis);
    }

    const closed: string[] = [];
    const errors: Array<{ id: string; error: string }> = [];
    let totalAutoAssessed = 0;

    for (const siklus of endedCycles) {
      // Siklus yang sudah terbuka tetap ditutup. Tim nonaktif tidak mendapat siklus baru.
      if (siklus.jenis === 'MINGGUAN' && siklus.timIsActive !== false) {
        const nextSunday = addDays(siklus.endDate, 1);
        const nextWeekEnd = addDays(nextSunday, 6);

        const sameMonth =
          nextSunday.getMonth() === siklus.startDate.getMonth() &&
          nextSunday.getFullYear() === siklus.startDate.getFullYear();

        if (sameMonth) {
          const nextBounds = getWeekBounds(nextSunday);
          const existing = await this.siklusRepo.findOpenByTim(
            siklus.timId,
            'MINGGUAN',
            nextBounds.start,
          );
          if (!existing) {
            const releaseDeadline = addDays(nextBounds.start, 1);
            releaseDeadline.setHours(10, 0, 0, 0);
            await createUseCase.execute({
              timId: siklus.timId,
              jenis: 'MINGGUAN',
              startDate: nextBounds.start,
              endDate: nextWeekEnd,
              releaseDeadline,
            });
          }
        }
      }

      const autoResult = await autoAssessUseCase.execute(siklus.id, today);
      totalAutoAssessed += autoResult.assessed;

      const result = await closeUseCase.execute(siklus.id, 'Otomatis ditutup oleh sistem');
      if (result.ok) {
        closed.push(siklus.id);
      } else {
        errors.push({ id: siklus.id, error: result.error.message ?? 'Unknown error' });
      }
    }

    return ok({ total: endedCycles.length, closed: closed.length, totalAutoAssessed, errors });
  }
}
