/**
 * Modul: Use case: CloseEndedCycle
 * Tanggung jawab: Satu langkah penutupan siklus yang endDate-nya sudah lewat.
 *   Dipakai bersama oleh cron close-cycles dan EnsureWeeklySiklus (cadangan saat
 *   ketua tim mendelegasikan), agar keduanya berperilaku sama:
 *     1. Siklus MINGGUAN tim aktif: pastikan siklus minggu berikutnya ada dan
 *        dirilis, hanya bila minggu itu masih di bulan yang sama (aturan batas
 *        bulan: tidak ada carry-over lintas bulan dari penutupan).
 *     2. Penilaian otomatis aktivitas non-DONE.
 *     3. Tutup siklus + carry-over. Siklus DRAFT yang tak pernah dirilis dirilis
 *        dulu tanpa notifikasi, karena entity hanya bisa menutup siklus yang
 *        sudah dirilis.
 */

import type { ISiklusPenugasanRepository } from '@/core/repositories/ISiklusPenugasanRepository';
import type { IAktivitasRepository } from '@/core/repositories/IAktivitasRepository';
import type { ILaporanBulananRepository } from '@/core/repositories/ILaporanBulananRepository';
import type { SiklusPenugasan } from '@/core/entities/SiklusPenugasan';
import { CloseSiklusPenugasanUseCase } from './CloseSiklusPenugasan';
import { CreateSiklusPenugasanUseCase } from './CreateSiklusPenugasan';
import { ReleaseSiklusPenugasanUseCase } from './ReleaseSiklusPenugasan';
import { AutoAssessSiklusAktivitasUseCase } from '@/core/use-cases/aktivitas/AutoAssessSiklusAktivitas';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface CloseEndedCycleResult {
  closed: boolean;
  autoAssessed: number;
  error?: string;
}

/** Use case: CloseEndedCycleUseCase. */
export class CloseEndedCycleUseCase {
  private readonly closeUseCase: CloseSiklusPenugasanUseCase;
  private readonly createUseCase: CreateSiklusPenugasanUseCase;
  private readonly releaseUseCase: ReleaseSiklusPenugasanUseCase;
  private readonly autoAssessUseCase: AutoAssessSiklusAktivitasUseCase;

  constructor(
    private readonly siklusRepo: ISiklusPenugasanRepository,
    aktivitasRepo: IAktivitasRepository,
    laporanRepo?: ILaporanBulananRepository,
    /** Opsional: PrismaClient untuk GenerateLaporan di CloseSiklus — diisi composition. */
    prismaForLaporan?: unknown,
  ) {
    this.closeUseCase = new CloseSiklusPenugasanUseCase(
      siklusRepo,
      aktivitasRepo,
      laporanRepo,
      prismaForLaporan as ConstructorParameters<typeof CloseSiklusPenugasanUseCase>[3],
    );
    this.createUseCase = new CreateSiklusPenugasanUseCase(siklusRepo);
    this.releaseUseCase = new ReleaseSiklusPenugasanUseCase(siklusRepo);
    this.autoAssessUseCase = new AutoAssessSiklusAktivitasUseCase(aktivitasRepo);
  }

  /** Menjalankan logika use case. `closedAt` dipakai untuk penilaian otomatis. */
  async execute(siklus: SiklusPenugasan, closedAt: Date): Promise<CloseEndedCycleResult> {
    if (siklus.jenis === 'MINGGUAN' && siklus.timIsActive !== false) {
      await this.ensureNextWeekInSameMonth(siklus);
    }

    if (siklus.status === 'DRAFT') {
      const released = await this.releaseUseCase.execute(siklus.id, null);
      if (!released.ok) {
        return { closed: false, autoAssessed: 0, error: released.error.message ?? 'Gagal merilis' };
      }
    }

    const autoResult = await this.autoAssessUseCase.execute(siklus.id, closedAt);
    const result = await this.closeUseCase.execute(siklus.id, 'Otomatis ditutup oleh sistem');
    if (!result.ok) {
      return {
        closed: false,
        autoAssessed: autoResult.assessed,
        error: result.error.message ?? 'Unknown error',
      };
    }
    return { closed: true, autoAssessed: autoResult.assessed };
  }

  /**
   * Siklus minggu berikutnya (Minggu setelah endDate) dibuat dan dirilis bila
   * masih di bulan yang sama dengan startDate siklus yang ditutup. Tanggal
   * siklus adalah tanggal kalender (00.00 UTC), jadi dibaca dengan getUTC*.
   */
  private async ensureNextWeekInSameMonth(siklus: SiklusPenugasan) {
    const nextStart = new Date(siklus.endDate.getTime() + DAY_MS);
    const sameMonth =
      nextStart.getUTCMonth() === siklus.startDate.getUTCMonth() &&
      nextStart.getUTCFullYear() === siklus.startDate.getUTCFullYear();
    if (!sameMonth) return;

    const nextEnd = new Date(nextStart.getTime() + 6 * DAY_MS);
    let next = await this.siklusRepo.findOpenByTim(siklus.timId, 'MINGGUAN', nextStart);
    if (!next) {
      const created = await this.createUseCase.execute({
        timId: siklus.timId,
        periodeKinerjaId: siklus.toJSON().periodeKinerjaId ?? null,
        jenis: 'MINGGUAN',
        startDate: nextStart,
        endDate: nextEnd,
      });
      if (!created.ok || !created.value.siklus) return;
      next = created.value.siklus;
    }
    if (next.status === 'DRAFT') {
      await this.releaseUseCase.execute(next.id, null);
    }
  }
}
