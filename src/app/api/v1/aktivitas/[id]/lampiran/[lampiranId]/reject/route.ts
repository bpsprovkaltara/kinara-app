/**
 * Modul: API: /api/v1/aktivitas/[id]/lampiran/[lampiranId]/reject
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { prisma } from '@/infrastructure/database/prisma/client';
import { rejectLampiranSchema } from '@/shared/validations/aktivitas-lampiran.validation';
import { resolveRejectAktivitasLampiranUseCase } from '@/application/composition/aktivitas-lampiran';
import { resolveKirimUlangNotifier } from '@/application/composition/kipapp';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { evaluateAktivitasAccessPolicy } from '@/application/policies/access-aktivitas-policy';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { ValidationError } from '@/application/errors/ValidationError';
import { ok } from '@/interface-adapters/http/api-response';

/** POST — Menolak lampiran aktivitas oleh ketua tim. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; lampiranId: string }> },
) {
  const session = await auth();
  const auditorDenial = auditorWriteDenial(session);
  if (auditorDenial) return auditorDenial;
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const pegawaiId = getPegawaiIdFromSession(session);
  if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

  return withErrorMapping(async () => {
    const { id, lampiranId } = await params;
    const access = await evaluateAktivitasAccessPolicy(prisma, pegawaiId, id);
    if (!access.context?.isKetua) throw new AuthorizationError('Forbidden');

    const body = await request.json();
    const v = rejectLampiranSchema.safeParse(body);
    if (!v.success) throw new ValidationError('Validation failed', v.error.errors);

    const useCase = resolveRejectAktivitasLampiranUseCase();
    const result = unwrap(await useCase.execute(id, lampiranId, pegawaiId, v.data.catatanRevisi));
    await invalidatePlanningViews();
    await resolveKirimUlangNotifier()(id);

    return ok(result.lampiran?.toJSON());
  });
}
