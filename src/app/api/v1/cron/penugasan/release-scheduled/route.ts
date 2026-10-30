/**
 * Modul: API: /api/v1/cron/penugasan/release-scheduled
 * Tanggung jawab: Endpoint cron — rilis semua siklus DRAFT yang jadwal rilisnya sudah tiba.
 * Keamanan: header `x-cron-secret` wajib cocok dengan env CRON_SECRET.
 */

import { after, NextRequest, NextResponse } from 'next/server';
import {
  resolveReleaseDueScheduledCyclesUseCase,
  resolveReleaseSiklusPushNotifier,
} from '@/application/composition/siklus-penugasan';
import { prisma } from '@/infrastructure/database/prisma/client';
import { withCronAdvisoryLock } from '@/shared/utils/cron-advisory-lock';
import { isValidCronSecret } from '@/interface-adapters/http/cron-auth';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';

/** POST — Jalankan release-scheduled cron. */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    if (!isValidCronSecret(request.headers.get('x-cron-secret'))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const locked = await withCronAdvisoryLock(prisma, 91_003, async () => {
      const useCase = resolveReleaseDueScheduledCyclesUseCase();
      return useCase.execute();
    });
    if (!locked.acquired) {
      return NextResponse.json({ error: 'Cron job already running' }, { status: 409 });
    }

    if (locked.result?.ok && locked.result.value.releasedIds.length > 0) {
      const releasedIds = locked.result.value.releasedIds;
      after(async () => {
        const notifier = resolveReleaseSiklusPushNotifier();
        await Promise.all(releasedIds.map((id) => notifier.notifyReleased(id)));
      });
    }
    return NextResponse.json(locked.result);
  });
}
