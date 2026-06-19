/**
 * Modul: API: /api/v1/cron/penugasan/open-cycles
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { resolveOpenCyclesForActiveTimsUseCase } from '@/application/composition/siklus-penugasan';
import { prisma } from '@/infrastructure/database/prisma/client';
import { withCronAdvisoryLock } from '@/shared/utils/cron-advisory-lock';
import { isValidCronSecret } from '@/interface-adapters/http/cron-auth';

/** POST — Membuat resource. */
export async function POST(request: NextRequest) {
  try {
    if (!isValidCronSecret(request.headers.get('x-cron-secret'))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const sp = request.nextUrl.searchParams;
    const jenis = (sp.get('jenis') === 'BULANAN' ? 'BULANAN' : 'MINGGUAN') as 'MINGGUAN' | 'BULANAN';

    const lockKey = jenis === 'MINGGUAN' ? 91_001 : 91_002;
    const locked = await withCronAdvisoryLock(prisma, lockKey, async () => {
      const useCase = resolveOpenCyclesForActiveTimsUseCase();
      return useCase.execute(jenis);
    });
    if (!locked.acquired) {
      return NextResponse.json({ error: 'Cron job already running' }, { status: 409 });
    }
    return NextResponse.json(locked.result);
  } catch (error) {
    console.error('Open cycles cron error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
