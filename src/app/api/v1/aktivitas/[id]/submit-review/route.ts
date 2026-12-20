/**
 * Modul: API: /api/v1/aktivitas/[id]/submit-review
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { prisma } from '@/infrastructure/database/prisma/client';
import { resolveSubmitAktivitasForReviewUseCase } from '@/application/composition/aktivitas-lampiran';
import { notifyTimKetua } from '@/shared/utils/create-notification';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { getTimIdFromAktivitas } from '@/application/policies/team-membership';
import { evaluateAktivitasAccessPolicy } from '@/application/policies/access-aktivitas-policy';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { ok } from '@/interface-adapters/http/api-response';

/** POST — Mengajukan aktivitas untuk ditinjau ketua tim. */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  const auditorDenial = auditorWriteDenial(session);
  if (auditorDenial) return auditorDenial;
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const pegawaiId = getPegawaiIdFromSession(session);
  if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

  return withErrorMapping(async () => {
    const { id } = await params;
    const access = await evaluateAktivitasAccessPolicy(prisma, pegawaiId, id);
    if (!access.allowed) throw new AuthorizationError('Forbidden');

    const useCase = resolveSubmitAktivitasForReviewUseCase();
    const result = unwrap(await useCase.execute(id));

    const timId = await getTimIdFromAktivitas(prisma, id);
    if (timId) {
      await notifyTimKetua(prisma, timId, {
        title: 'Perlu verifikasi bukti',
        message: 'Ada aktivitas menunggu verifikasi bukti dukung.',
        link: '/task',
      });
    }

    await invalidatePlanningViews();

    return ok(result.aktivitas?.toJSON());
  });
}
