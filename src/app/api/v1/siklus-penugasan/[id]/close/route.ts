/**
 * Modul: API: /api/v1/siklus-penugasan/[id]/close
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { resolveCloseSiklusPenugasanUseCase } from '@/application/composition/siklus-penugasan';
import { closeSiklusSchema } from '@/shared/validations/siklus-penugasan.validation';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { mapErrorToHttp } from '@/interface-adapters/http/map-error-to-http';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { isKetuaTim } from '@/application/policies/team-membership';

/** POST — Membuat resource. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const v = closeSiklusSchema.safeParse(body);

    const siklus = await prisma.siklusPenugasan.findUnique({ where: { id }, select: { timId: true } });
    if (!siklus) return NextResponse.json({ error: 'Siklus tidak ditemukan' }, { status: 404 });

    const ketua = await isKetuaTim(prisma, pegawaiId, siklus.timId);
    if (!ketua) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const useCase = resolveCloseSiklusPenugasanUseCase();
    const result = unwrap(await useCase.execute(id, v.success ? v.data.catatanPenutupan : undefined));
    await invalidatePlanningViews();

    return NextResponse.json({
      success: true,
      data: result.siklus?.toJSON(),
      carryOverCount: result.carryOverCount,
      incompleteCount: result.incompleteCount,
    });
  } catch (error) {
    console.error('Close siklus error:', error);
    return mapErrorToHttp(error);
  }
}
