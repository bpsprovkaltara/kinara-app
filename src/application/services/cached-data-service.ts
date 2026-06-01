/**
 * Modul: cached-data-service.ts
 * Tanggung jawab: Modul sumber application/services/cached-data-service.ts.
 */

import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaUnitKerjaRepository } from '@/infrastructure/database/repositories/PrismaUnitKerjaRepository';
import { PrismaPeriodeKinerjaRepository } from '@/infrastructure/database/repositories/PrismaPeriodeKinerjaRepository';
import { createCachedFetcher, CACHE_TAGS } from '@/shared/utils/cache-utils';

const unitKerjaRepository = new PrismaUnitKerjaRepository(prisma);
const periodeKinerjaRepository = new PrismaPeriodeKinerjaRepository(prisma);
export const getCachedUnitKerja = createCachedFetcher(
  async (filters: any) => {
    const [data, total] = await Promise.all([
      unitKerjaRepository.findAll(filters),
      unitKerjaRepository.count(filters),
    ]);
    return { data: data.map(d => d.toJSON()), total };
  },
  ['all-unit-kerja'],
  { tags: [CACHE_TAGS.UNIT_KERJA], revalidate: 3600 }
);
export const getCachedPeriodeKinerja = createCachedFetcher(
  async (filters: any) => {
    const [data, total] = await Promise.all([
      periodeKinerjaRepository.findAll(filters),
      periodeKinerjaRepository.count(filters),
    ]);
    return { data: data.map(d => d.toJSON()), total };
  },
  ['all-periode-kinerja'],
  { tags: [CACHE_TAGS.PERIODE_KINERJA], revalidate: 3600 }
);
export const getCachedActivePeriode = createCachedFetcher(
  async () => {
    const result = await periodeKinerjaRepository.findActive();
    return result ? result.toJSON() : null;
  },
  ['active-periode'],
  { tags: [CACHE_TAGS.PERIODE_KINERJA], revalidate: 3600 }
);
