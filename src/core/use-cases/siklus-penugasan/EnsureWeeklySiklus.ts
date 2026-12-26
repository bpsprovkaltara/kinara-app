/**
 * Modul: Use case: EnsureWeeklySiklus
 * Tanggung jawab: Pastikan siklus mingguan sebuah tim untuk "minggu ini" atau
 *   "minggu depan" (kalender WITA) ada dan sudah dirilis, lalu kembalikan.
 *
 * Ini cadangan untuk penjadwal (cron open-cycles/close-cycles): bila penjadwal
 * belum jalan, ketua tim tetap bisa mendelegasikan tanpa membuat atau merilis
 * siklus sendiri. Langkahnya:
 *   1. Tutup siklus tim yang endDate-nya sudah lewat (sama dengan cron
 *      close-cycles, termasuk penilaian otomatis dan aturan batas bulan).
 *   2. Cari siklus minggu yang diminta; buat bila belum ada.
 *   3. Rilis tanpa notifikasi bila masih DRAFT. Anggota sudah mendapat
 *      notifikasi per tugas saat didelegasikan.
 */

import type { ISiklusPenugasanRepository } from '@/core/repositories/ISiklusPenugasanRepository';
import type { IAktivitasRepository } from '@/core/repositories/IAktivitasRepository';
import type { ILaporanBulananRepository } from '@/core/repositories/ILaporanBulananRepository';
import type { ITimRepository } from '@/core/repositories/ITimRepository';
import type { SiklusPenugasan } from '@/core/entities/SiklusPenugasan';
import { CloseEndedCycleUseCase } from './CloseEndedCycle';
import { CreateSiklusPenugasanUseCase } from './CreateSiklusPenugasan';
import { ReleaseSiklusPenugasanUseCase } from './ReleaseSiklusPenugasan';
import { MAX_CLOSE_PASSES } from './CloseDueCyclesForActiveTims';
import { getWitaWeekBounds, witaCalendarDate } from '@/shared/utils/siklus-dates';
import { err, ok, type Result } from '@/shared-kernel/result';
import {
  ConflictError,
  domainErrorFromMessage,
  unexpectedDomainError,
  type DomainError,
} from '@/core/errors/domain-error';

export type MingguSiklus = 'INI' | 'DEPAN';

export interface EnsureWeeklySiklusInput {
  timId: string;
  minggu?: MingguSiklus;
  /** Instant acuan; default sekarang. Tanggal dibaca dalam WITA. */
  now?: Date;
  /** Tutup dulu siklus tim yang sudah lewat. Default true. */
  closeEnded?: boolean;
}

export interface EnsureWeeklySiklusOutput {
  siklus: SiklusPenugasan;
  /** true bila siklus baru dibuat pada panggilan ini. */
  created: boolean;
  /** Jumlah siklus lama tim yang ditutup pada panggilan ini. */
  closedCount: number;
}

/** Use case: EnsureWeeklySiklusUseCase. */
export class EnsureWeeklySiklusUseCase {
  constructor(
    private readonly siklusRepo: ISiklusPenugasanRepository,
    private readonly timRepo: ITimRepository,
    private readonly aktivitasRepo: IAktivitasRepository,
    private readonly laporanRepo?: ILaporanBulananRepository,
    /** Opsional: PrismaClient untuk GenerateLaporan di CloseSiklus — diisi composition. */
    private readonly prismaForLaporan?: unknown,
  ) {}

  /** Menjalankan logika use case. */
  async execute(
    input: EnsureWeeklySiklusInput,
  ): Promise<Result<EnsureWeeklySiklusOutput, DomainError>> {
    try {
      const now = input.now ?? new Date();
      const tim = await this.timRepo.findById(input.timId);
      if (!tim) return err(domainErrorFromMessage('Tim tidak ditemukan'));
      if (!tim.isActive) {
        return err(domainErrorFromMessage('Tim tidak aktif, siklus baru tidak dibuat'));
      }

      const closedCount =
        input.closeEnded === false ? 0 : await this.closeEndedForTim(input.timId, now);

      const { start, end } = getWitaWeekBounds(now, input.minggu === 'DEPAN' ? 1 : 0);
      let siklus = await this.siklusRepo.findOpenByTim(input.timId, 'MINGGUAN', start);
      let created = false;

      if (!siklus) {
        const closedSameWeek = await this.siklusRepo.findAll({
          timId: input.timId,
          jenis: 'MINGGUAN',
          status: 'DITUTUP',
        });
        if (closedSameWeek.some((s) => s.startDate.getTime() === start.getTime())) {
          return err(
            new ConflictError('Siklus minggu ini sudah ditutup. Pilih minggu depan untuk tugas baru.'),
          );
        }

        const result = await new CreateSiklusPenugasanUseCase(this.siklusRepo).execute({
          timId: input.timId,
          periodeKinerjaId: tim.periodeId ?? null,
          jenis: 'MINGGUAN',
          startDate: start,
          endDate: end,
        });
        if (!result.ok) {
          // Permintaan bersamaan bisa sudah membuatnya; ambil ulang sebelum menyerah.
          siklus = await this.siklusRepo.findOpenByTim(input.timId, 'MINGGUAN', start);
          if (!siklus) return err(result.error);
        } else {
          siklus = result.value.siklus;
          created = true;
        }
      }

      if (siklus.status === 'DRAFT') {
        const released = await new ReleaseSiklusPenugasanUseCase(this.siklusRepo).execute(
          siklus.id,
          null,
        );
        if (!released.ok) return err(released.error);
        if (released.value.siklus) siklus = released.value.siklus;
      }

      return ok({ siklus, created, closedCount });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Gagal menyiapkan siklus mingguan'));
    }
  }

  private async closeEndedForTim(timId: string, now: Date): Promise<number> {
    const step = new CloseEndedCycleUseCase(
      this.siklusRepo,
      this.aktivitasRepo,
      this.laporanRepo,
      this.prismaForLaporan,
    );
    const today = witaCalendarDate(now);
    const attempted = new Set<string>();
    let closed = 0;
    for (let pass = 0; pass < MAX_CLOSE_PASSES; pass++) {
      const ended = (await this.siklusRepo.findEndedOpenCycles(today, timId)).filter(
        (s) => !attempted.has(s.id),
      );
      if (ended.length === 0) break;
      for (const siklus of ended) {
        attempted.add(siklus.id);
        const result = await step.execute(siklus, now);
        if (result.closed) closed++;
      }
    }
    return closed;
  }
}
