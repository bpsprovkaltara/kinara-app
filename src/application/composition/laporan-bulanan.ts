/**
 * Modul: Composition: laporan-bulanan.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaLaporanBulananRepository } from '@/infrastructure/database/repositories/PrismaLaporanBulananRepository';
import { GenerateLaporanBulananUseCase } from '@/core/use-cases/laporan-bulanan/GenerateLaporanBulanan';
import { ListLaporanBulananUseCase } from '@/core/use-cases/laporan-bulanan/ListLaporanBulanan';
import { GetLaporanBulananUseCase } from '@/core/use-cases/laporan-bulanan/GetLaporanBulanan';
import { DeleteLaporanBulananUseCase } from '@/core/use-cases/laporan-bulanan/DeleteLaporanBulanan';

function buildRepository() {
  return new PrismaLaporanBulananRepository(prisma);
}

export function resolveGenerateLaporanBulananUseCase() {
  return new GenerateLaporanBulananUseCase(buildRepository(), prisma);
}

export function resolveListLaporanBulananUseCase() {
  return new ListLaporanBulananUseCase(buildRepository());
}

export function resolveGetLaporanBulananUseCase() {
  return new GetLaporanBulananUseCase(buildRepository());
}

export function resolveDeleteLaporanBulananUseCase() {
  return new DeleteLaporanBulananUseCase(buildRepository());
}
