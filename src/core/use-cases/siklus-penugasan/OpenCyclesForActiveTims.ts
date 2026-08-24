/**
 * Modul: Use case: OpenCyclesForActiveTims
 * Tanggung jawab: Buka siklus penugasan untuk semua tim aktif (cron).
 * Dependency di-inject — tidak menginstansiasi Prisma repo di dalam use case.
 */

import type { ISiklusPenugasanRepository } from '@/core/repositories/ISiklusPenugasanRepository';
import type { ITimRepository } from '@/core/repositories/ITimRepository';
import type { INotificationPort } from '@/core/ports/INotificationPort';
import { CreateSiklusPenugasanUseCase } from './CreateSiklusPenugasan';
import { getWeekBounds, getMonthBounds, addDays } from '@/shared/utils/siklus-dates';
import { ok } from '@/shared-kernel/result';

/** Use case: OpenCyclesForActiveTimsUseCase. */
export class OpenCyclesForActiveTimsUseCase {
  constructor(
    private readonly siklusRepo: ISiklusPenugasanRepository,
    private readonly timRepo: ITimRepository,
    private readonly notifications: INotificationPort,
  ) {}

  /** Menjalankan logika use case. */
  async execute(jenis: 'MINGGUAN' | 'BULANAN' = 'MINGGUAN') {
    const create = new CreateSiklusPenugasanUseCase(this.siklusRepo);

    const bounds = jenis === 'MINGGUAN' ? getWeekBounds() : getMonthBounds();
    const releaseDeadline = addDays(bounds.start, jenis === 'MINGGUAN' ? 1 : 3);
    releaseDeadline.setHours(10, 0, 0, 0);

    const tims = await this.timRepo.findAll({ isActive: true, limit: 10_000 });

    const opened: string[] = [];
    const skipped: string[] = [];

    for (const tim of tims) {
      const existing = await this.siklusRepo.findOpenByTim(tim.id, jenis, bounds.start);
      if (existing) {
        skipped.push(tim.id);
        continue;
      }
      const result = await create.execute({
        timId: tim.id,
        periodeKinerjaId: tim.periodeId ?? null,
        jenis,
        startDate: bounds.start,
        endDate: bounds.end,
        releaseDeadline,
      });
      if (result.ok) {
        opened.push(tim.id);
        await this.notifications.notifyTimKetua(tim.id, {
          title: 'Rilis penugasan diperlukan',
          message: `Silakan susun dan rilis penugasan ${jenis.toLowerCase()} untuk tim ${tim.name}.`,
          link: '/task',
        });
      }
    }

    return ok({ opened: opened.length, skipped: skipped.length });
  }
}
