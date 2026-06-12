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
import { prisma } from '@/infrastructure/database/prisma/client';
import { resolveMarkAktivitasAsReviewedUseCase } from '@/application/composition/aktivitas';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';
import { canAccessAktivitas, getPegawaiIdFromSession } from '@/shared/utils/check-authorization';

/** POST — Tandai aktivitas sudah direview oleh ketua tim. */
export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id } = await params;
    const access = await canAccessAktivitas(prisma, pegawaiId, id);
    if (!access.isKetua) throw new AuthorizationError('Forbidden');

    const useCase = resolveMarkAktivitasAsReviewedUseCase();
    const result = await useCase.execute(id);
    if (!result.success) {
      throw new ValidationError(result.error ?? 'Gagal menandai aktivitas');
    }

    return ok(result.aktivitas?.toJSON());
  });
}
