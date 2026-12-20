/**
 * Modul: API: /api/v1/aktivitas/[id]/tautkan
 * Tanggung jawab: Tempelan pertama catatan belum tertaut, dan tautan ulang
 *   catatan yang kartunya sudah diarsipkan.
 *
 * Policy mengizinkan pemilik dan ketua yang masih se-tim dengan pemilik.
 * Use case hanya menerima RK hidup pada tim yang ketua itu pimpin dan yang
 * masih mencantumkan pemilik. Catatan yang sudah tertaut ke kartu hidup
 * tidak dipindah.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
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

/** POST — Pemilik atau ketua yang berwenang menempelkan catatan ke satu RK Anggota. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  const auditorDenial = auditorWriteDenial(session);
  if (auditorDenial) return auditorDenial;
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
