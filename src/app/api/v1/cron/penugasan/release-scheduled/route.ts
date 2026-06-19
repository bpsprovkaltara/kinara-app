/**
 * Modul: API: /api/v1/cron/penugasan/release-scheduled
 * Tanggung jawab: Endpoint cron — rilis semua siklus DRAFT yang jadwal rilisnya sudah tiba.
 *
 * Keamanan: header `x-cron-secret` wajib cocok dengan env CRON_SECRET.
 * Idempoten: siklus yang sudah DIRILIS tidak diproses ulang.
 * Dijadwalkan: setiap jam (atau beberapa kali sehari) via scheduler eksternal.
 */

import { NextRequest, NextResponse } from 'next/server';
import { resolveReleaseDueScheduledCyclesUseCase } from '@/application/composition/siklus-penugasan';
import { prisma } from '@/infrastructure/database/prisma/client';
import { withCronAdvisoryLock } from '@/shared/utils/cron-advisory-lock';
import { isValidCronSecret } from '@/interface-adapters/http/cron-auth';

/** POST — Jalankan release-scheduled cron. */
export async function POST(request: NextRequest) {
  try {
    // Verifikasi cron secret sebelum menjalankan proses
    if (!isValidCronSecret(request.headers.get('x-cron-secret'))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const locked = await withCronAdvisoryLock(prisma, 91_003, async () => {
      const useCase = resolveReleaseDueScheduledCyclesUseCase();
      return useCase.execute();
    });
    if (!locked.acquired) {
      return NextResponse.json({ error: 'Cron job already running' }, { status: 409 });
    }
    return NextResponse.json(locked.result);
  } catch (error) {
    console.error('Release scheduled cron error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
