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
import {
  createKipappKirimService,
  type KipappKirimService,
} from '@/application/services/kipapp/kipapp-kirim-service';

export function resolveKipappImportService(): KipappImportService {
  return createKipappImportService({ prisma, invalidateCaches: invalidatePlanningViews });
}

export function resolveKipappKirimService(): KipappKirimService {
  return createKipappKirimService({ prisma });
}
