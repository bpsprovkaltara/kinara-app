/**
 * Modul: Composition: laporan-bulanan.ts
 * Tanggung jawab: Wiring dependency use case + repository (composition root).
 */

import { prisma } from '@/infrastructure/database/prisma/client';
import type { Prisma } from '@/infrastructure/database/prisma/generated-client';
import { PrismaLaporanBulananRepository } from '@/infrastructure/database/repositories/PrismaLaporanBulananRepository';
import { GenerateLaporanBulananUseCase } from '@/core/use-cases/laporan-bulanan/GenerateLaporanBulanan';
import { ListLaporanBulananUseCase } from '@/core/use-cases/laporan-bulanan/ListLaporanBulanan';
import { GetLaporanBulananUseCase } from '@/core/use-cases/laporan-bulanan/GetLaporanBulanan';
import { DeleteLaporanBulananUseCase } from '@/core/use-cases/laporan-bulanan/DeleteLaporanBulanan';
import type {
  AktivitasLaporanRow,
  AnggotaTimLaporanRow,
  LaporanBulananDb,
} from '@/core/ports/database';

function buildRepository() {
  return new PrismaLaporanBulananRepository(prisma);
}

/**
 * Adapter tipis prisma → port LaporanBulananDb milik core. Query aktivitas dan
 * anggotaTim memakai join relation yang tidak tercakup payload dasar delegate,
 * jadi args + hasil di-cast di boundary composition ini — satu-satunya tempat
 * tipe Prisma disentuh untuk jalur laporan bulanan.
 */
export function buildLaporanBulananDb(): LaporanBulananDb {
  return {
    tim: {
      findUnique: (args: unknown) =>
        prisma.tim.findUnique(args as Prisma.TimFindUniqueArgs),
    },
    pegawai: {
      findUnique: (args: unknown) =>
        prisma.pegawai.findUnique(args as Prisma.PegawaiFindUniqueArgs),
    },
    aktivitas: {
      findMany: (args: unknown) =>
        prisma.aktivitas.findMany(
          args as Prisma.AktivitasFindManyArgs,
        ) as unknown as Promise<AktivitasLaporanRow[]>,
    },
    anggotaTim: {
      findMany: (args: unknown) =>
        prisma.anggotaTim.findMany(
          args as Prisma.AnggotaTimFindManyArgs,
        ) as unknown as Promise<AnggotaTimLaporanRow[]>,
    },
  };
}

export function resolveGenerateLaporanBulananUseCase() {
  return new GenerateLaporanBulananUseCase(buildRepository(), buildLaporanBulananDb());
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
