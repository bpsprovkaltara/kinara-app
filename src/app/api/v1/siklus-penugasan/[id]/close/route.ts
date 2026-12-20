/**
 * Modul: API: /api/v1/siklus-penugasan/[id]/close
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { prisma } from '@/infrastructure/database/prisma/client';
import { resolveCloseSiklusPenugasanUseCase } from '@/application/composition/siklus-penugasan';
import { closeSiklusSchema } from '@/shared/validations/siklus-penugasan.validation';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { assertKetuaOfSiklus } from '@/application/policies/access-siklus-policy';

/** POST — Tutup siklus penugasan. */
export async function POST(
  request: NextRequest,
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
    const body = await request.json().catch(() => ({}));
    const v = closeSiklusSchema.safeParse(body);

    // Validasi keberadaan siklus dan hak akses ketua tim sekaligus.
    await assertKetuaOfSiklus(prisma, pegawaiId, id);

    const useCase = resolveCloseSiklusPenugasanUseCase();
    const result = unwrap(await useCase.execute(id, v.success ? v.data.catatanPenutupan : undefined));
    await invalidatePlanningViews();

    return ok(result.siklus?.toJSON(), {
      carryOverCount: result.carryOverCount,
      incompleteCount: result.incompleteCount,
    });
  });
}
