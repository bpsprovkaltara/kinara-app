/**
 * Modul: Use case: CloseDueCyclesForActiveTims
 * Tanggung jawab: Tutup semua siklus DIRILIS/BERJALAN yang endDate-nya sudah lewat.
 *   Sebelum menutup siklus MINGGUAN, pastikan siklus minggu berikut sudah ada
 *   (buat jika belum ada DAN masih dalam bulan yang sama). Carry-over tugas belum
 *   selesai ke siklus berikut dilakukan oleh CloseSiklusPenugasanUseCase.
 *
 * Aturan carry-over bulan:
 *   - MINGGUAN: carry-over hanya jika siklus minggu berikut masih dalam bulan yang sama.
 *     Jika sudah lintas bulan → tutup saja tanpa membuat siklus baru.
 *   - BULANAN: tidak ada carry-over lintas bulan; CloseSiklusPenugasanUseCase menangani
 *     findNextSiklus sendiri — jika tidak ada siklus berikut, carry-over tidak terjadi.
 *
 * Idempoten: siklus yang sudah DITUTUP tidak akan diproses ulang.
 * Auto-assess: aktivitas non-DONE dinilai otomatis sebelum siklus ditutup.
 * Auto-generate laporan: saat menutup siklus BULANAN, laporan dihasilkan oleh
 *   CloseSiklusPenugasanUseCase (best-effort).
 */

import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { PrismaSiklusPenugasanRepository } from '@/infrastructure/database/repositories/PrismaSiklusPenugasanRepository';
import { PrismaAktivitasRepository } from '@/infrastructure/database/repositories/PrismaAktivitasRepository';
import { PrismaLaporanBulananRepository } from '@/infrastructure/database/repositories/PrismaLaporanBulananRepository';
import { CloseSiklusPenugasanUseCase } from './CloseSiklusPenugasan';
import { CreateSiklusPenugasanUseCase } from './CreateSiklusPenugasan';
import { AutoAssessSiklusAktivitasUseCase } from '@/core/use-cases/aktivitas/AutoAssessSiklusAktivitas';
import { getWeekBounds, addDays } from '@/shared/utils/siklus-dates';

/** Use case: CloseDueCyclesForActiveTimsUseCase. */
export class CloseDueCyclesForActiveTimsUseCase {
  constructor(private prisma: PrismaClient) {}

  /** Menjalankan logika use case. */
  async execute(today = new Date(), jenis?: 'MINGGUAN' | 'BULANAN') {
    const repo = new PrismaSiklusPenugasanRepository(this.prisma);
    const aktivitasRepo = new PrismaAktivitasRepository(this.prisma);
    // Wiring laporan repo agar laporan BULANAN di-generate otomatis saat close
    const laporanRepo = new PrismaLaporanBulananRepository(this.prisma);
    const closeUseCase = new CloseSiklusPenugasanUseCase(repo, aktivitasRepo, laporanRepo, this.prisma);
    const createUseCase = new CreateSiklusPenugasanUseCase(repo);
    const autoAssessUseCase = new AutoAssessSiklusAktivitasUseCase(aktivitasRepo);

    // Ambil hanya siklus dengan jenis yang diminta, atau semua jika tidak ditentukan
    let endedCycles = await repo.findEndedOpenCycles(today);
    if (jenis) {
      endedCycles = endedCycles.filter((s) => s.jenis === jenis);
    }

    const closed: string[] = [];
    const errors: Array<{ id: string; error: string }> = [];
    let totalAutoAssessed = 0;

    for (const siklus of endedCycles) {
      // Untuk siklus MINGGUAN: siapkan siklus berikut jika masih dalam bulan yang sama
      if (siklus.jenis === 'MINGGUAN') {
        const nextSunday = addDays(siklus.endDate, 1); // Minggu setelah Sabtu akhir siklus
        const nextWeekEnd = addDays(nextSunday, 6);    // Sabtu berikutnya

        // Cek apakah Minggu pertama minggu berikut masih dalam bulan yang sama
        // dengan bulan awal siklus saat ini (bukan endDate, karena endDate bisa sudah lintas bulan)
        const sameMonth =
          nextSunday.getMonth() === siklus.startDate.getMonth() &&
          nextSunday.getFullYear() === siklus.startDate.getFullYear();

        if (sameMonth) {
          // Pastikan siklus minggu berikut sudah ada; buat jika belum
          const nextBounds = getWeekBounds(nextSunday);
          const existing = await repo.findOpenByTim(siklus.timId, 'MINGGUAN', nextBounds.start);
          if (!existing) {
            // Ambil periodeKinerjaId dari siklus saat ini agar konsisten
            const currentRow = await this.prisma.siklusPenugasan.findUnique({
              where: { id: siklus.id },
              select: { periodeKinerjaId: true },
            });
            const releaseDeadline = addDays(nextBounds.start, 1);
            releaseDeadline.setHours(10, 0, 0, 0);
            await createUseCase.execute({
              timId: siklus.timId,
              periodeKinerjaId: currentRow?.periodeKinerjaId ?? null,
              jenis: 'MINGGUAN',
              startDate: nextBounds.start,
              endDate: nextWeekEnd,
              releaseDeadline,
            });
          }
        }
        // Jika nextSunday lintas bulan → tidak buat siklus baru; carry-over tidak terjadi
        // karena findNextSiklus tidak akan menemukan siklus dalam bulan yang sama
      }

      // Auto-assess semua aktivitas non-DONE sebelum siklus ditutup.
      // Dengan ini, closeWithCarryOver tidak akan menemukan incomplete → tidak ada carry-over.
      const autoResult = await autoAssessUseCase.execute(siklus.id, today);
      totalAutoAssessed += autoResult.assessed;

      // Tutup siklus; carry-over dan auto-generate laporan ditangani use case close.
      const result = await closeUseCase.execute(siklus.id, 'Otomatis ditutup oleh sistem');
      if (result.success) {
        closed.push(siklus.id);
      } else {
        errors.push({ id: siklus.id, error: result.error ?? 'Unknown error' });
      }
    }

    return {
      success: true as const,
      total: endedCycles.length,
      closed: closed.length,
      totalAutoAssessed,
      errors,
    };
  }
}
