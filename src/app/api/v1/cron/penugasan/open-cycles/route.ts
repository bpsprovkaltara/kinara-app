/**
 * Modul: API: /api/v1/cron/penugasan/open-cycles
 * Tanggung jawab: Endpoint cron — buka siklus untuk tim aktif. Auth via x-cron-secret.
 */

import { NextRequest, NextResponse } from 'next/server';
import { resolveOpenCyclesForActiveTimsUseCase } from '@/application/composition/siklus-penugasan';
import { prisma } from '@/infrastructure/database/prisma/client';
import { withCronAdvisoryLock } from '@/shared/utils/cron-advisory-lock';
import { isValidCronSecret } from '@/interface-adapters/http/cron-auth';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';

/** POST — Jalankan open-cycles cron. */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    if (!isValidCronSecret(request.headers.get('x-cron-secret'))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const sp = request.nextUrl.searchParams;
    const jenis = (sp.get('jenis') === 'BULANAN' ? 'BULANAN' : 'MINGGUAN') as
      | 'MINGGUAN'
      | 'BULANAN';

    const lockKey = jenis === 'MINGGUAN' ? 91_001 : 91_002;
    const locked = await withCronAdvisoryLock(prisma, lockKey, async () => {
      const useCase = resolveOpenCyclesForActiveTimsUseCase();
      return useCase.execute(jenis);
    });
    if (!locked.acquired) {
      return NextResponse.json({ error: 'Cron job already running' }, { status: 409 });
    }
    return NextResponse.json(locked.result);
  });
}
