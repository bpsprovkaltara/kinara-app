/**
 * Modul: API: /api/v1/siklus-penugasan/[id]/release
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { after, NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { prisma } from '@/infrastructure/database/prisma/client';
import {
  resolveReleaseSiklusPenugasanUseCase,
  resolveReleaseSiklusPushNotifier,
} from '@/application/composition/siklus-penugasan';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { assertKetuaOfSiklus } from '@/application/policies/access-siklus-policy';

/** POST — Rilis siklus penugasan. */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id } = await params;

    // Validasi keberadaan siklus dan hak akses ketua tim sekaligus.
    await assertKetuaOfSiklus(prisma, pegawaiId, id);

    const useCase = resolveReleaseSiklusPenugasanUseCase();
    const result = unwrap(await useCase.execute(id, pegawaiId));
    await invalidatePlanningViews();

    if (result.transitioned) {
      after(async () => {
        await resolveReleaseSiklusPushNotifier().notifyReleased(id);
      });
    }

    return ok(result.siklus?.toJSON());
  });
}
