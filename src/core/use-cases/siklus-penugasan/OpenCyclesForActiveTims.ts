/**
 * Modul: Use case: OpenCyclesForActiveTims
 * Tanggung jawab: Operasi bisnis Open Cycles For Active Tims pada domain siklus-penugasan.
 */

import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { PrismaSiklusPenugasanRepository } from '@/infrastructure/database/repositories/PrismaSiklusPenugasanRepository';
import { CreateSiklusPenugasanUseCase } from './CreateSiklusPenugasan';
import { getWeekBounds, getMonthBounds, addDays } from '@/shared/utils/siklus-dates';
import { notifyTimKetua } from '@/shared/utils/create-notification';
import { err, ok } from '@/shared-kernel/result';

/** Use case: OpenCyclesForActiveTimsUseCase. */
export class OpenCyclesForActiveTimsUseCase {
  constructor(private prisma: PrismaClient) {}

  /** Menjalankan logika use case. */
  async execute(jenis: 'MINGGUAN' | 'BULANAN' = 'MINGGUAN') {
    const repo = new PrismaSiklusPenugasanRepository(this.prisma);
    const create = new CreateSiklusPenugasanUseCase(repo);

    const bounds = jenis === 'MINGGUAN' ? getWeekBounds() : getMonthBounds();
    const releaseDeadline = addDays(bounds.start, jenis === 'MINGGUAN' ? 1 : 3);
    releaseDeadline.setHours(10, 0, 0, 0);

    const tims = await this.prisma.tim.findMany({
      where: { isActive: true, deletedAt: null },
      select: { id: true, name: true, periodeId: true },
    });

    const opened: string[] = [];
    const skipped: string[] = [];

    for (const tim of tims) {
      const existing = await repo.findOpenByTim(tim.id, jenis, bounds.start);
      if (existing) {
        skipped.push(tim.id);
        continue;
      }
      const result = await create.execute({
        timId: tim.id,
        periodeKinerjaId: tim.periodeId,
        jenis,
        startDate: bounds.start,
        endDate: bounds.end,
        releaseDeadline,
      });
      if (result.ok) {
        opened.push(tim.id);
        await notifyTimKetua(this.prisma, tim.id, {
          title: 'Rilis penugasan diperlukan',
          message: `Silakan susun dan rilis penugasan ${jenis.toLowerCase()} untuk tim ${tim.name}.`,
          link: '/task',
        });
      }
    }

    return ok({ opened: opened.length, skipped: skipped.length });
  }
}
