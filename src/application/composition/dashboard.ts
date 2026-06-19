/**
 * Modul: Composition: dashboard.ts
 * Tanggung jawab: Wiring dependency use case dashboard + repository (composition root).
 */

import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaDashboardRepository } from '@/infrastructure/database/repositories/PrismaDashboardRepository';
import { GetDashboardMetricsUseCase } from '@/core/use-cases/dashboard/GetDashboardMetrics';

/** Resolver use case agregasi metrik dashboard. */
export function resolveGetDashboardMetricsUseCase() {
  return new GetDashboardMetricsUseCase(new PrismaDashboardRepository(prisma));
}
