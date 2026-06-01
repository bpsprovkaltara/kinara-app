/**
 * Modul: API: /api/v1/aktivitas/[id]/lampiran/[lampiranId]/reject
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { rejectLampiranSchema } from '@/shared/validations/aktivitas-lampiran.validation';
import { resolveRejectAktivitasLampiranUseCase } from '@/application/composition/aktivitas-lampiran';
import { canAccessAktivitas, getPegawaiIdFromSession } from '@/shared/utils/check-authorization';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';

/** POST — Membuat resource. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; lampiranId: string }> },
) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id, lampiranId } = await params;
    const access = await canAccessAktivitas(prisma, pegawaiId, id);
    if (!access.isKetua) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await request.json();
    const v = rejectLampiranSchema.safeParse(body);
    if (!v.success) {
      return NextResponse.json({ error: 'Validation failed', details: v.error.errors }, { status: 400 });
    }

    const useCase = resolveRejectAktivitasLampiranUseCase();
    const result = await useCase.execute(lampiranId, pegawaiId, v.data.catatanRevisi);
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });
    await invalidatePlanningViews();

    return NextResponse.json({ success: true, data: result.lampiran?.toJSON() });
  } catch (error) {
    console.error('Reject lampiran error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
