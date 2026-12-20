/**
 * Modul: API: /api/v1/rk-anggota/[id]/anggota/[pegawaiId]
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { resolveRemoveAnggotaRKAnggotaUseCase } from '@/application/composition/rk-anggota';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { evaluateRKAnggotaAccessPolicy } from '@/application/policies/access-rk-anggota-policy';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';

type Params = { params: Promise<{ id: string; pegawaiId: string }> };

/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(_request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const sessionPegawaiId = getPegawaiIdFromSession(session);
    if (!sessionPegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id, pegawaiId } = await params;
    const decision = await evaluateRKAnggotaAccessPolicy(prisma, sessionPegawaiId, id);
    if (!decision.allowed || !decision.context?.isKetua) {
      throw new AuthorizationError('Forbidden');
    }

    const useCase = resolveRemoveAnggotaRKAnggotaUseCase();
    const result = unwrap(await useCase.execute({ rkAnggotaId: id, pegawaiId }));
        return NextResponse.json({ success: true });
  });
}
