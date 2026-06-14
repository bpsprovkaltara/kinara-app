/**
 * Modul: Use case: GenerateLaporanBulanan
 * Tanggung jawab: Generate (atau regenerate idempotent) laporan bulanan untuk
 *   scope TIM atau PEGAWAI. Jika laporan untuk kombinasi yang sama sudah ada,
 *   snapshot diperbarui — bukan duplikat baru.
 *
 * Aturan bisnis:
 *   - scope TIM wajib timId.
 *   - scope PEGAWAI wajib pegawaiId.
 *   - bulan harus antara 1–12.
 *   - Idempotent: laporan dengan kombinasi (scope, timId/pegawaiId, tahun, bulan) yang
 *     sama akan diperbarui jika sudah ada.
 */

import { ILaporanBulananRepository } from '@/core/repositories/ILaporanBulananRepository';
import { LaporanBulananBuilder } from '@/core/services/LaporanBulananBuilder';
import type { LaporanScope } from '@/core/entities/LaporanBulanan';
import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { err, ok } from '@/shared-kernel/result';
import { domainErrorFromMessage, unexpectedDomainError } from '@/core/errors/domain-error';

export interface GenerateLaporanBulananInput {
  scope: LaporanScope;
  timId?: string | null;
  pegawaiId?: string | null;
  tahun: number;
  bulan: number;
  periodeKinerjaId?: string | null;
  siklusPenugasanId?: string | null;
  generatedById?: string | null;
}

/** Use case: GenerateLaporanBulananUseCase. */
export class GenerateLaporanBulananUseCase {
  private builder: LaporanBulananBuilder;

  constructor(
    private repo: ILaporanBulananRepository,
    private prisma: PrismaClient,
  ) {
    this.builder = new LaporanBulananBuilder(prisma);
  }

  /**
   * Jalankan generate laporan.
   * Mengembalikan laporan yang dihasilkan/diperbarui.
   */
  async execute(input: GenerateLaporanBulananInput) {
    try {
      // Validasi scope vs target
      if (input.scope === 'TIM' && !input.timId) {
        return err(domainErrorFromMessage('timId wajib diisi untuk scope TIM'));
      }
      if (input.scope === 'PEGAWAI' && !input.pegawaiId) {
        return err(domainErrorFromMessage('pegawaiId wajib diisi untuk scope PEGAWAI'));
      }
      if (input.bulan < 1 || input.bulan > 12) {
        return err(domainErrorFromMessage('Bulan harus antara 1 dan 12'));
      }

      // Bangun snapshot sesuai scope
      let snapshotResult: {
        snapshot: Record<string, unknown>;
        totalAktivitas: number;
        aktivitasSelesai: number;
        persenPenyelesaian: number;
        totalProyek: number;
        judul: string;
      };

      if (input.scope === 'TIM') {
        snapshotResult = await this.builder.buildTimSnapshot(
          input.timId!,
          input.tahun,
          input.bulan,
          input.siklusPenugasanId,
        );
      } else {
        snapshotResult = await this.builder.buildPegawaiSnapshot(
          input.pegawaiId!,
          input.tahun,
          input.bulan,
          input.siklusPenugasanId,
        );
      }

      // Cek apakah laporan sudah ada (idempotent)
      const existing = await this.repo.findExisting(
        input.scope,
        input.timId ?? null,
        input.pegawaiId ?? null,
        input.tahun,
        input.bulan,
      );

      let laporan;
      if (existing) {
        // Perbarui snapshot laporan yang sudah ada
        const updated = existing.update({
          snapshot: snapshotResult.snapshot as Record<string, unknown>,
          totalAktivitas: snapshotResult.totalAktivitas,
          aktivitasSelesai: snapshotResult.aktivitasSelesai,
          persenPenyelesaian: snapshotResult.persenPenyelesaian,
          totalProyek: snapshotResult.totalProyek,
          judul: snapshotResult.judul,
          generatedById: input.generatedById ?? existing.generatedById,
          generatedAt: new Date(),
        });
        laporan = await this.repo.save(updated);
      } else {
        // Buat laporan baru
        laporan = await this.repo.create({
          periodeKinerjaId: input.periodeKinerjaId ?? null,
          siklusPenugasanId: input.siklusPenugasanId ?? null,
          scope: input.scope,
          timId: input.timId ?? null,
          pegawaiId: input.pegawaiId ?? null,
          tahun: input.tahun,
          bulan: input.bulan,
          judul: snapshotResult.judul,
          status: 'FINAL',
          totalAktivitas: snapshotResult.totalAktivitas,
          aktivitasSelesai: snapshotResult.aktivitasSelesai,
          persenPenyelesaian: snapshotResult.persenPenyelesaian,
          totalProyek: snapshotResult.totalProyek,
          snapshot: snapshotResult.snapshot as Record<string, unknown>,
          generatedById: input.generatedById ?? null,
        });
      }

      return ok({ laporan });
    } catch (e) {
      return err(unexpectedDomainError(e, 'Gagal generate laporan'));
    }
  }
}
