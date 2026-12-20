/**
 * Modul: API: /api/v1/aktivitas/[id]/mark-reviewed
 * Tanggung jawab: Ketua tim menandai aktivitas sudah dilihat/direview (REVIEW → REVIEWED)
 *   tanpa langsung memberikan skor. Aktivitas REVIEWED mendapat skor tertinggi
 *   dalam auto-assessment saat siklus ditutup.
 *
 * Otorisasi: hanya ketua tim yang mengampu aktivitas ini.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { prisma } from '@/infrastructure/database/prisma/client';
import { resolveMarkAktivitasAsReviewedUseCase } from '@/application/composition/aktivitas';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { evaluateAktivitasAccessPolicy } from '@/application/policies/access-aktivitas-policy';

/** POST — Tandai aktivitas sudah direview oleh ketua tim. */
export async function POST(
  _request: NextRequest,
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
    const access = await evaluateAktivitasAccessPolicy(prisma, pegawaiId, id);
    if (!access.context?.isKetua) throw new AuthorizationError('Forbidden');

    const useCase = resolveMarkAktivitasAsReviewedUseCase();
    const result = unwrap(await useCase.execute(id));

    return ok(result.aktivitas?.toJSON());
  });
}
