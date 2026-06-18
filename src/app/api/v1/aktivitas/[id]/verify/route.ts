/**
 * Modul: API: /api/v1/aktivitas/[id]/verify
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { resolveVerifyAktivitasCompletionUseCase } from '@/application/composition/aktivitas-lampiran';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { verifyAktivitasSchema } from '@/shared/validations/aktivitas-lampiran.validation';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { mapErrorToHttp } from '@/interface-adapters/http/map-error-to-http';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { evaluateAktivitasAccessPolicy } from '@/application/policies/access-aktivitas-policy';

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
    const access = await evaluateAktivitasAccessPolicy(prisma, pegawaiId, id);
    if (!access.context?.isKetua) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    const body = await request.json().catch(() => ({}));
    const v = verifyAktivitasSchema.safeParse(body);
    if (!v.success) {
      return NextResponse.json({ error: 'Rentang nilai aktivitas wajib dipilih' }, { status: 400 });
    }

    const useCase = resolveVerifyAktivitasCompletionUseCase();
    const result = unwrap(await useCase.execute(id, {
      rentangNilai: v.data.rentangNilai,
      dinilaiById: pegawaiId,
    }));
    await invalidatePlanningViews();

    return NextResponse.json({
      success: true,
      data: result.aktivitas?.toJSON(),
      outcome: result.outcome,
    });
  } catch (error) {
    console.error('Verify aktivitas error:', error);
    return mapErrorToHttp(error);
  }
}
