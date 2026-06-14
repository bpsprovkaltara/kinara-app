/**
 * Modul: Use case: CloseSiklusPenugasan
 * Tanggung jawab: Operasi bisnis Close Siklus Penugasan pada domain siklus-penugasan.
 *   Jika siklus yang ditutup berjenis BULANAN, secara otomatis men-generate laporan
 *   bulanan untuk tim dan tiap anggota (best-effort: kegagalan laporan tidak
 *   membatalkan penutupan siklus).
 */

import { ISiklusPenugasanRepository } from '@/core/repositories/ISiklusPenugasanRepository';
import { IAktivitasRepository } from '@/core/repositories/IAktivitasRepository';
import { ILaporanBulananRepository } from '@/core/repositories/ILaporanBulananRepository';
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

/** Use case: CloseSiklusPenugasanUseCase. */
export class CloseSiklusPenugasanUseCase {
  constructor(
    private siklusRepo: ISiklusPenugasanRepository,
    private aktivitasRepo: IAktivitasRepository,
    /** Opsional — jika disediakan, laporan BULANAN di-generate otomatis saat close. */
    private laporanRepo?: ILaporanBulananRepository,
    private prismaForLaporan?: PrismaClient,
  ) {}

  /** Menjalankan logika use case. */
  async execute(siklusId: string, catatanPenutupan?: string) {
    try {
      let closedSiklus;
      let carryOverCount = 0;
      let incompleteCount = 0;

      if (this.siklusRepo.closeWithCarryOver) {
        const result = await this.siklusRepo.closeWithCarryOver(
          siklusId,
          catatanPenutupan,
        );
        closedSiklus = result.siklus;
        carryOverCount = result.carryOverCount;
        incompleteCount = result.incompleteCount;
      } else {
        const siklus = await this.siklusRepo.findById(siklusId);
        if (!siklus) return err(domainErrorFromMessage('Siklus tidak ditemukan'));

        const closed = siklus.close(catatanPenutupan);
        closedSiklus = await this.siklusRepo.save(closed);

        const incomplete = await this.aktivitasRepo.findIncompleteBySiklus(siklusId);
        incompleteCount = incomplete.length;
        if (incomplete.length > 0) {
          const next = await this.siklusRepo.findNextSiklus(
            siklus.timId,
            siklus.jenis,
            siklus.endDate,
          );
          if (next) {
            carryOverCount = await this.aktivitasRepo.carryOverToSiklus(
              incomplete.map((a) => a.id),
              next.id,
            );
          }
        }
      }

      // Auto-generate laporan BULANAN (best-effort; tidak membatalkan close jika gagal)
      if (
        closedSiklus.jenis === 'BULANAN' &&
        this.laporanRepo &&
        this.prismaForLaporan
      ) {
        await this.autoGenerateLaporanBulanan(closedSiklus, siklusId).catch((err) => {
          console.error('[CloseSiklusPenugasan] Gagal generate laporan bulanan otomatis:', err);
        });
      }

      return ok({ siklus: closedSiklus, carryOverCount, incompleteCount });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Failed'));
    }
  }

  /**
   * Generate laporan bulanan untuk tim + tiap anggota tim.
   * Dipanggil setelah siklus BULANAN berhasil ditutup.
   */
  private async autoGenerateLaporanBulanan(
    siklus: { timId: string; startDate: Date; jenis: string },
    siklusId: string,
  ): Promise<void> {
    if (!this.laporanRepo || !this.prismaForLaporan) return;

    // Lazy import untuk menghindari circular dependency di layer core
    const { LaporanBulananBuilder } = await import('@/core/services/LaporanBulananBuilder');
    const builder = new LaporanBulananBuilder(this.prismaForLaporan);

    const tahun = siklus.startDate.getFullYear();
    const bulan = siklus.startDate.getMonth() + 1;

    // 1. Laporan TIM
    const timResult = await builder.buildTimSnapshot(siklus.timId, tahun, bulan, siklusId);
    const existingTim = await this.laporanRepo.findExisting('TIM', siklus.timId, null, tahun, bulan);
    if (existingTim) {
      const updated = existingTim.update({
        snapshot: timResult.snapshot as Record<string, unknown>,
        totalAktivitas: timResult.totalAktivitas,
        aktivitasSelesai: timResult.aktivitasSelesai,
        persenPenyelesaian: timResult.persenPenyelesaian,
        totalProyek: timResult.totalProyek,
        judul: timResult.judul,
        generatedAt: new Date(),
      });
      await this.laporanRepo.save(updated);
    } else {
      await this.laporanRepo.create({
        siklusPenugasanId: siklusId,
        scope: 'TIM',
        timId: siklus.timId,
        pegawaiId: null,
        tahun,
        bulan,
        judul: timResult.judul,
        status: 'FINAL',
        totalAktivitas: timResult.totalAktivitas,
        aktivitasSelesai: timResult.aktivitasSelesai,
        persenPenyelesaian: timResult.persenPenyelesaian,
        totalProyek: timResult.totalProyek,
        snapshot: timResult.snapshot as Record<string, unknown>,
        generatedById: null,
      });
    }

    // 2. Laporan per anggota tim
    const anggotaList = await this.prismaForLaporan.anggotaTim.findMany({
      where: { timId: siklus.timId, deletedAt: null },
      select: { pegawaiId: true },
    });

    for (const { pegawaiId } of anggotaList) {
      try {
        const pegResult = await builder.buildPegawaiSnapshot(pegawaiId, tahun, bulan, siklusId);
        const existingPeg = await this.laporanRepo.findExisting('PEGAWAI', null, pegawaiId, tahun, bulan);
        if (existingPeg) {
          const updated = existingPeg.update({
            snapshot: pegResult.snapshot as Record<string, unknown>,
            totalAktivitas: pegResult.totalAktivitas,
            aktivitasSelesai: pegResult.aktivitasSelesai,
            persenPenyelesaian: pegResult.persenPenyelesaian,
            totalProyek: pegResult.totalProyek,
            judul: pegResult.judul,
            generatedAt: new Date(),
          });
          await this.laporanRepo.save(updated);
        } else {
          await this.laporanRepo.create({
            siklusPenugasanId: siklusId,
            scope: 'PEGAWAI',
            timId: null,
            pegawaiId,
            tahun,
            bulan,
            judul: pegResult.judul,
            status: 'FINAL',
            totalAktivitas: pegResult.totalAktivitas,
            aktivitasSelesai: pegResult.aktivitasSelesai,
            persenPenyelesaian: pegResult.persenPenyelesaian,
            totalProyek: pegResult.totalProyek,
            snapshot: pegResult.snapshot as Record<string, unknown>,
            generatedById: null,
          });
        }
      } catch (err) {
        console.error(`[CloseSiklusPenugasan] Gagal generate laporan anggota ${pegawaiId}:`, err);
      }
    }
  }
}
