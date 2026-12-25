/**
 * Modul: Use case: OpenCyclesForActiveTims
 * Tanggung jawab: Buka siklus penugasan untuk semua tim aktif (cron).
 * Dependency di-inject — tidak menginstansiasi Prisma repo di dalam use case.
 *
 * MINGGUAN: minggu Minggu–Sabtu menurut kalender WITA, langsung dirilis tanpa
 *   notifikasi rilis ke anggota (anggota sudah diberi tahu per tugas saat
 *   didelegasikan), sehingga ketua tim tidak perlu membuat atau merilis siklus.
 *   Ketua diberi satu pengingat bahwa minggu baru sudah dimulai.
 * BULANAN: tetap DRAFT dan ketua diminta merilis, seperti sebelumnya.
 */

import type { ISiklusPenugasanRepository } from '@/core/repositories/ISiklusPenugasanRepository';
import type { ITimRepository } from '@/core/repositories/ITimRepository';
import type { INotificationPort } from '@/core/ports/INotificationPort';
import { CreateSiklusPenugasanUseCase } from './CreateSiklusPenugasan';
import { ReleaseSiklusPenugasanUseCase } from './ReleaseSiklusPenugasan';
import {
  getMonthBounds,
  addDays,
  getWitaWeekBounds,
  formatRentangMinggu,
} from '@/shared/utils/siklus-dates';
import { ok } from '@/shared-kernel/result';

/** Use case: OpenCyclesForActiveTimsUseCase. */
export class OpenCyclesForActiveTimsUseCase {
  constructor(
    private readonly siklusRepo: ISiklusPenugasanRepository,
    private readonly timRepo: ITimRepository,
    private readonly notifications: INotificationPort,
  ) {}

  /** Menjalankan logika use case. */
  async execute(jenis: 'MINGGUAN' | 'BULANAN' = 'MINGGUAN', now = new Date()) {
    const create = new CreateSiklusPenugasanUseCase(this.siklusRepo);
    const release = new ReleaseSiklusPenugasanUseCase(this.siklusRepo);
    const weekly = jenis === 'MINGGUAN';

    const bounds = weekly ? getWitaWeekBounds(now) : getMonthBounds(now);
    let releaseDeadline: Date | null = null;
    if (!weekly) {
      releaseDeadline = addDays(bounds.start, 3);
      releaseDeadline.setHours(10, 0, 0, 0);
    }

    const tims = await this.timRepo.findAll({ isActive: true, limit: 10_000 });

    const opened: string[] = [];
    const skipped: string[] = [];

    for (const tim of tims) {
      const existing = await this.siklusRepo.findOpenByTim(tim.id, jenis, bounds.start);
      if (existing) {
        // Siklus minggu ini bisa sudah dibuat oleh penutupan minggu lalu atau oleh
        // delegasi ketua; pastikan tetap dirilis.
        if (weekly && existing.status === 'DRAFT') {
          await release.execute(existing.id, null);
        }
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
      if (!result.ok) continue;
      opened.push(tim.id);

      if (weekly) {
        if (result.value.siklus) await release.execute(result.value.siklus.id, null);
        await this.notifications.notifyTimKetua(tim.id, {
          title: 'Minggu baru sudah dimulai',
          message: `Siklus mingguan ${formatRentangMinggu(bounds.start, bounds.end)} untuk tim ${tim.name} sudah dibuka. Silakan bagikan tugas kepada anggota.`,
          link: '/delegasi-tugas',
        });
      } else {
        await this.notifications.notifyTimKetua(tim.id, {
          title: 'Rilis penugasan diperlukan',
          message: `Silakan susun dan rilis penugasan bulanan untuk tim ${tim.name}.`,
          link: '/task',
        });
      }
    }

    return ok({ opened: opened.length, skipped: skipped.length });
  }
}
