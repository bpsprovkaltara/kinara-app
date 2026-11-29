/**
 * Modul: API: /api/v1/aktivitas/[id]/tautkan
 * Tanggung jawab: Tempelan pertama catatan belum tertaut ke RK Anggota.
 *
 * Policy umum mengizinkan ketua melihat catatan anggota. Tempelan di route
 * ini hanya untuk pemilik; use case menolak ketua. Tautan ulang dan tempelan
 * oleh ketua bukan tanggung jawab endpoint ini.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { prisma } from '@/infrastructure/database/prisma/client';
import { resolveLinkAktivitasToRkAnggotaUseCase } from '@/application/composition/aktivitas';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { evaluateAktivitasAccessPolicy } from '@/application/policies/access-aktivitas-policy';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { ValidationError } from '@/application/errors/ValidationError';
import { ok } from '@/interface-adapters/http/api-response';
import { tautkanAktivitasSchema } from '@/shared/validations/aktivitas.validation';

/** POST — Pemilik menempelkan catatan belum tertaut ke satu RK Anggota. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const pegawaiId = getPegawaiIdFromSession(session);
  if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

  return withErrorMapping(async () => {
    const { id } = await params;
    const access = await evaluateAktivitasAccessPolicy(prisma, pegawaiId, id);
    if (!access.allowed) throw new AuthorizationError('Forbidden');

    const body = await request.json().catch(() => null);
    const parsed = tautkanAktivitasSchema.safeParse(body);
    if (!parsed.success) throw new ValidationError('Data tidak valid', parsed.error.errors);

    const useCase = resolveLinkAktivitasToRkAnggotaUseCase();
    const result = unwrap(
      await useCase.execute({
        aktivitasId: id,
        rkAnggotaId: parsed.data.rkAnggotaId,
        actorPegawaiId: pegawaiId,
      }),
    );

    await invalidatePlanningViews();
    return ok(result.aktivitas.toJSON());
  });
}
