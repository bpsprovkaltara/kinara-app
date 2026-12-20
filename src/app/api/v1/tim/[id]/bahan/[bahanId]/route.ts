/**
 * Modul: API: /api/v1/tim/[id]/bahan/[bahanId]
 * Tanggung jawab: Route handler REST; auth + otorisasi keanggotaan tim.
 *   - DELETE: lepaskan bahan dari tim (semua anggota aktif diizinkan).
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { prisma } from '@/infrastructure/database/prisma/client';
import { resolveBahanRepository } from '@/application/composition/bahan';
import { evaluateTimBahanAccessPolicy } from '@/application/policies/access-tim-bahan-policy';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { noContent } from '@/interface-adapters/http/api-response';
import { AuthorizationError } from '@/application/errors/AuthorizationError';

type Params = { params: Promise<{ id: string; bahanId: string }> };

/** DELETE — Lepaskan bahan dari tim. */
export async function DELETE(_req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id: timId, bahanId } = await params;
    const decision = await evaluateTimBahanAccessPolicy(prisma, pegawaiId, timId);
    if (!decision.allowed) {
      throw new AuthorizationError(decision.reason || 'Forbidden');
    }

    await resolveBahanRepository().detachFromTim(timId, bahanId);
    return noContent();
  });
}
