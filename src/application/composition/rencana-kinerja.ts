/**
 * Modul: Composition: rencana-kinerja.ts
 * Tanggung jawab: Wiring dependency use case agregat rencana kinerja (composition root).
 *
 * Route GET /api/v1/rencana-kinerja memanggil resolver ini untuk mendapatkan
 * instans use case tanpa menyentuh Prisma secara langsung.
 */

import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaIKURepository } from '@/infrastructure/database/repositories/PrismaIKURepository';
import { GetRencanaKinerjaHierarchyUseCase } from '@/core/use-cases/rencana-kinerja/GetRencanaKinerjaHierarchy';

/** Resolver use case hierarki rencana kinerja (read-only). */
export function resolveGetRencanaKinerjaHierarchyUseCase() {
  return new GetRencanaKinerjaHierarchyUseCase(new PrismaIKURepository(prisma));
}
