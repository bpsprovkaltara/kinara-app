/**
 * Modul: API: /api/v1/proyek/[id]/bahan/[bahanId]
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { prisma } from '@/infrastructure/database/prisma/client';
import { resolveBahanRepository } from '@/application/composition/bahan';
import { evaluateProyekEditAccessPolicy } from '@/application/policies/access-proyek-policy';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { noContent } from '@/interface-adapters/http/api-response';
import { AuthorizationError } from '@/application/errors/AuthorizationError';

type Params = { params: Promise<{ id: string; bahanId: string }> };

/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(_req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id: proyekId, bahanId } = await params;
    const decision = await evaluateProyekEditAccessPolicy(prisma, pegawaiId, proyekId);
    if (!decision.allowed) {
      throw new AuthorizationError(decision.reason || 'Forbidden');
    }

    await resolveBahanRepository().detachFromProyek(proyekId, bahanId);
    return noContent();
  });
}
