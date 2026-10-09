/**
 * Modul: composition root integrasi KIPAPP.
 * Route import dan reprocess berbagi service yang sama dengan invalidasi planning cache.
 */

import { prisma } from '@/infrastructure/database/prisma/client';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import {
  createKipappImportService,
  type KipappImportService,
} from '@/application/services/kipapp/kipapp-import-service';

export function resolveKipappImportService(): KipappImportService {
  return createKipappImportService({ prisma, invalidateCaches: invalidatePlanningViews });
}
