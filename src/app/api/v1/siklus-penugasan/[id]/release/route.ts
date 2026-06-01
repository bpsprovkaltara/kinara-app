/**
 * Modul: API: /api/v1/siklus-penugasan/[id]/release
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { resolveReleaseSiklusPenugasanUseCase } from '@/application/composition/siklus-penugasan';
import { getPegawaiIdFromSession, isKetuaTim } from '@/shared/utils/check-authorization';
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
    const siklus = await prisma.siklusPenugasan.findUnique({ where: { id }, select: { timId: true } });
    if (!siklus) return NextResponse.json({ error: 'Siklus tidak ditemukan' }, { status: 404 });

    const ketua = await isKetuaTim(prisma, pegawaiId, siklus.timId);
    if (!ketua) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const useCase = resolveReleaseSiklusPenugasanUseCase();
    const result = await useCase.execute(id, pegawaiId);
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });
    await invalidatePlanningViews();

    return NextResponse.json({ success: true, data: result.siklus?.toJSON() });
  } catch (error) {
    console.error('Release siklus error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
