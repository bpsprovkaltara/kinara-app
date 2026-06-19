/**
 * Modul: Composition: search.ts
 * Tanggung jawab: Wiring dependency use case GlobalSearch + repository (composition root).
 */

import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaSearchRepository } from '@/infrastructure/database/repositories/PrismaSearchRepository';
import { GlobalSearchUseCase } from '@/core/use-cases/search/GlobalSearch';

/** Resolver use case pencarian global. */
export function resolveGlobalSearchUseCase() {
  return new GlobalSearchUseCase(new PrismaSearchRepository(prisma));
}
