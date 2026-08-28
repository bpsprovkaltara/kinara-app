/**
 * Modul: API: /api/v1/aktivitas/[id]/lampiran/[lampiranId]/approve
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { resolveApproveAktivitasLampiranUseCase } from '@/application/composition/aktivitas-lampiran';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { evaluateAktivitasAccessPolicy } from '@/application/policies/access-aktivitas-policy';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { ok } from '@/interface-adapters/http/api-response';

/** POST — Menyetujui lampiran aktivitas oleh ketua tim. */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string; lampiranId: string }> },
) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });
    const { id, lampiranId } = await params;
    const access = await evaluateAktivitasAccessPolicy(prisma, pegawaiId, id);
    if (!access.context?.isKetua) throw new AuthorizationError('Forbidden');

    const useCase = resolveApproveAktivitasLampiranUseCase();
    const result = unwrap(await useCase.execute(lampiranId, pegawaiId));
    await invalidatePlanningViews();

    return ok(result.lampiran?.toJSON());
  });
}
