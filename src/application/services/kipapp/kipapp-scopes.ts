/**
 * Modul: registry scope impor KIPAPP → handler runner entri.
 */

import type { PrismaClient } from '@/infrastructure/database/prisma/generated-client';
import { KipappScopeEnum } from '@/shared/validations/kipapp.validation';
import { errorRun, runEntries, type EntryRunResult, type Fence } from '@/application/services/kipapp/kipapp-entry';
import { proyekHandler } from '@/application/services/kipapp/kipapp-scope-proyek';
import { rkProyekHandler } from '@/application/services/kipapp/kipapp-scope-rk-proyek';
import { timMatriksHandler } from '@/application/services/kipapp/kipapp-scope-tim-matriks';

/** Scope berasal dari raw tersimpan (string), jadi divalidasi ulang sebelum dipakai. */
export async function runScope(prisma: PrismaClient, scope: string, payload: unknown, fence: Fence): Promise<EntryRunResult> {
  const parsed = KipappScopeEnum.safeParse(scope);
  if (!parsed.success) return errorRun(`Scope KIPAPP "${scope}" tidak dikenal`);
  switch (parsed.data) {
    case 'tim_matriks':
      return runEntries(prisma, timMatriksHandler, payload, fence);
    case 'proyek':
      return runEntries(prisma, proyekHandler, payload, fence);
    case 'rk_proyek':
      return runEntries(prisma, rkProyekHandler, payload, fence);
  }
}
