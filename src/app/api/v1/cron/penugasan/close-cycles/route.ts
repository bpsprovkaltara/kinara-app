/**
 * Modul: API: /api/v1/cron/penugasan/close-cycles
 * Tanggung jawab: Endpoint cron — tutup siklus DIRILIS/BERJALAN yang endDate-nya sudah lewat.
 * Keamanan: header `x-cron-secret` wajib cocok dengan env CRON_SECRET.
 */

import { NextRequest, NextResponse } from 'next/server';
import { resolveCloseDueCyclesForActiveTimsUseCase } from '@/application/composition/siklus-penugasan';
import { prisma } from '@/infrastructure/database/prisma/client';
import { withCronAdvisoryLock } from '@/shared/utils/cron-advisory-lock';
import { isValidCronSecret } from '@/interface-adapters/http/cron-auth';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';

/** POST — Jalankan close-cycles cron. */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    if (!isValidCronSecret(request.headers.get('x-cron-secret'))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const sp = request.nextUrl.searchParams;
    const jenis = sp.get('jenis');
    const jenisFilter =
      jenis === 'MINGGUAN' ? 'MINGGUAN' : jenis === 'BULANAN' ? 'BULANAN' : undefined;

    const lockKey =
      jenisFilter === 'MINGGUAN' ? 91_004 : jenisFilter === 'BULANAN' ? 91_005 : 91_006;
    const locked = await withCronAdvisoryLock(prisma, lockKey, async () => {
      const useCase = resolveCloseDueCyclesForActiveTimsUseCase();
      return useCase.execute(new Date(), jenisFilter);
    });
    if (!locked.acquired) {
      return NextResponse.json({ error: 'Cron job already running' }, { status: 409 });
    }
    return NextResponse.json(locked.result);
  });
}
