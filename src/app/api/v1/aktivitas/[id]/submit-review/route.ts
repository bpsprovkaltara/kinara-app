/**
 * Modul: API: /api/v1/aktivitas/[id]/submit-review
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { resolveSubmitAktivitasForReviewUseCase } from '@/application/composition/aktivitas-lampiran';
import { notifyTimKetua } from '@/shared/utils/create-notification';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { mapErrorToHttp } from '@/interface-adapters/http/map-error-to-http';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { getTimIdFromAktivitas } from '@/application/policies/team-membership';
import { evaluateAktivitasAccessPolicy } from '@/application/policies/access-aktivitas-policy';

/** POST — Membuat resource. */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id } = await params;
    const access = await evaluateAktivitasAccessPolicy(prisma, pegawaiId, id);
    if (!access.allowed) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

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

    return NextResponse.json({ success: true, data: result.aktivitas?.toJSON() });
  } catch (error) {
    console.error('Submit review error:', error);
    return mapErrorToHttp(error);
  }
}
