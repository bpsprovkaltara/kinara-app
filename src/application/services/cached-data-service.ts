/**
 * Modul: cached-data-service.ts
 * Tanggung jawab: Modul sumber application/services/cached-data-service.ts.
 */

import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaUnitKerjaRepository } from '@/infrastructure/database/repositories/PrismaUnitKerjaRepository';
import { PrismaPeriodeKinerjaRepository } from '@/infrastructure/database/repositories/PrismaPeriodeKinerjaRepository';
import { cacheLife, cacheTag } from 'next/cache';
import { CACHE_TAGS } from '@/shared/utils/cache-utils';

const unitKerjaRepository = new PrismaUnitKerjaRepository(prisma);
const periodeKinerjaRepository = new PrismaPeriodeKinerjaRepository(prisma);
const REFERENCE_CACHE_REVALIDATE_SECONDS = 3600;

/** Mengambil daftar unit kerja melalui cache referensi bersama. */
export async function getCachedUnitKerja(filters: any) {
  'use cache';
  cacheLife({ revalidate: REFERENCE_CACHE_REVALIDATE_SECONDS });
  cacheTag(CACHE_TAGS.UNIT_KERJA);

  const [data, total] = await Promise.all([
    unitKerjaRepository.findAll(filters),
    unitKerjaRepository.count(filters),
  ]);
  return { data: data.map((item) => item.toJSON()), total };
}

/** Mengambil daftar periode kinerja melalui cache referensi bersama. */
export async function getCachedPeriodeKinerja(filters: any) {
  'use cache';
  cacheLife({ revalidate: REFERENCE_CACHE_REVALIDATE_SECONDS });
  cacheTag(CACHE_TAGS.PERIODE_KINERJA);

  const [data, total] = await Promise.all([
    periodeKinerjaRepository.findAll(filters),
    periodeKinerjaRepository.count(filters),
  ]);
  return { data: data.map((item) => item.toJSON()), total };
}

/** Mengambil periode kinerja aktif melalui cache referensi bersama. */
export async function getCachedActivePeriode() {
  'use cache';
  cacheLife({ revalidate: REFERENCE_CACHE_REVALIDATE_SECONDS });
  cacheTag(CACHE_TAGS.PERIODE_KINERJA);

  const result = await periodeKinerjaRepository.findActive();
  return result ? result.toJSON() : null;
}
