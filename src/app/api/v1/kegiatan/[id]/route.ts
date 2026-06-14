/**
 * Modul: API: /api/v1/kegiatan/[id]
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { UpdateKegiatanSchema } from '@/shared/validations/kegiatan.validation';
import {
  resolveKegiatanRepository,
  resolveDeleteKegiatanUseCase,
  resolveUpdateKegiatanUseCase,
} from '@/application/composition/kegiatan';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';
import { evaluateKegiatanEditAccessPolicy } from '@/application/policies/access-kegiatan-policy';
import { prisma } from '@/infrastructure/database/prisma/client';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { buildKegiatanListScope } from '@/shared/utils/api-list-scope';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';

type Params = { params: Promise<{ id: string }> };

/** GET — Detail satu resource. */
export async function GET(_request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const repository = resolveKegiatanRepository();
    const kegiatan = await repository.findByIdInScope(id, buildKegiatanListScope(session));
    if (!kegiatan) throw new NotFoundError('Kegiatan not found');
    return ok(kegiatan.toJSON());
  });
}

/** PATCH — Memperbarui resource. */
export async function PATCH(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const body = await request.json();
    const v = UpdateKegiatanSchema.safeParse(body);
    if (!v.success) {
      throw new ValidationError('Validation failed', v.error.errors);
    }

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const decision = await evaluateKegiatanEditAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed) {
      throw new AuthorizationError(decision.reason || 'Forbidden');
    }

    const useCase = resolveUpdateKegiatanUseCase();
    const result = unwrap(await useCase.execute({ id, data: v.data }));
        return ok(result.kegiatan?.toJSON());
  });
}

/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(_request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const decision = await evaluateKegiatanEditAccessPolicy(prisma, pegawaiId, id);
    if (!decision.allowed) {
      throw new AuthorizationError(decision.reason || 'Forbidden');
    }

    const useCase = resolveDeleteKegiatanUseCase();
    const result = unwrap(await useCase.execute({ id }));
        return NextResponse.json({ success: true });
  });
}
