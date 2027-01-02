/**
 * Modul: API: /api/v1/tim/[id]/bahan
 * Tanggung jawab: Route handler REST; auth + otorisasi keanggotaan tim + validasi Zod.
 *   - GET: daftar bahan yang terlampir ke tim (scope baca tim: anggota dan admin).
 *   - POST: lampirkan bahan ke tim (semua anggota aktif dapat melampirkan).
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { prisma } from '@/infrastructure/database/prisma/client';
import { loadVisibleBahan } from '@/interface-adapters/http/load-visible-bahan';
import { AttachBahanSchema } from '@/shared/validations/bahan.validation';
import { resolveBahanRepository } from '@/application/composition/bahan';
import { evaluateTimBahanAccessPolicy } from '@/application/policies/access-tim-bahan-policy';
import { canReadTim } from '@/application/policies/access-tim-policy';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok, created } from '@/interface-adapters/http/api-response';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';

type Params = { params: Promise<{ id: string }> };

/** GET — Daftar bahan terlampir pada tim. */
export async function GET(_req: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id: timId } = await params;
    // Baca mengikuti scope tim (lebih luas dari hak lampir: admin ikut boleh).
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId || !(await canReadTim(prisma, pegawaiId, timId))) {
      throw new NotFoundError('Tim not found');
    }
    const data = await resolveBahanRepository().listByTim(timId, pegawaiId);
    return ok(data, { total: data.length });
  });
}

/** POST — Lampirkan bahan ke tim (semua anggota aktif diizinkan). */
export async function POST(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const { id: timId } = await params;
    const decision = await evaluateTimBahanAccessPolicy(prisma, pegawaiId, timId);
    if (!decision.allowed) {
      throw new AuthorizationError(decision.reason || 'Forbidden');
    }

    const v = AttachBahanSchema.safeParse(await request.json());
    if (!v.success) {
      throw new ValidationError('Validation failed', v.error.errors);
    }

    await loadVisibleBahan(v.data.bahanId, pegawaiId);
    const link = await resolveBahanRepository().attachToTim(timId, {
      ...v.data,
      addedById: session.user?.id,
    });
    return created(link);
  });
}
