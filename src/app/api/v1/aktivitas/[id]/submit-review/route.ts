/**
 * Modul: API: /api/v1/aktivitas/[id]/submit-review
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { resolveSubmitAktivitasForReviewUseCase } from '@/application/composition/aktivitas-lampiran';
import {
  canAccessAktivitas,
  getPegawaiIdFromSession,
  getTimIdFromAktivitas,
} from '@/shared/utils/check-authorization';
import { notifyTimKetua } from '@/shared/utils/create-notification';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';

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
    const access = await canAccessAktivitas(prisma, pegawaiId, id);
    if (!access.canAccess) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const useCase = resolveSubmitAktivitasForReviewUseCase();
    const result = await useCase.execute(id);
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });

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
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
