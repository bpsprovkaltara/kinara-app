/**
 * Modul: API: /api/v1/aktivitas/[id]/reject-proposal
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { rejectProposalSchema } from '@/shared/validations/aktivitas-lampiran.validation';
import { resolveRejectAktivitasProposalUseCase } from '@/application/composition/aktivitas-lampiran';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';

import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { ValidationError } from '@/application/errors/ValidationError';
import { ok } from '@/interface-adapters/http/api-response';
import { evaluateAktivitasAccessPolicy } from '@/application/composition/policies';

/** POST — Menolak usulan aktivitas BOTTOM_UP dari anggota. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });
    const { id } = await params;
    const access = await evaluateAktivitasAccessPolicy(pegawaiId, id);
    if (!access.context?.isKetua) throw new AuthorizationError('Forbidden');

    const body = await request.json();
    const v = rejectProposalSchema.safeParse(body);
    if (!v.success) throw new ValidationError('Validation failed', v.error.issues);

    const useCase = resolveRejectAktivitasProposalUseCase();
    const result = unwrap(await useCase.execute(id, pegawaiId, v.data.rejectionReason));
    await invalidatePlanningViews();

    return ok(result.aktivitas?.toJSON());
  });
}
