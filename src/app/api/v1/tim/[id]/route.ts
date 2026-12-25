/**
 * API Route: Tim [id]
 *
 * Handles GET, PATCH, DELETE for a specific tim.
 */

import { NextRequest, NextResponse } from 'next/server';
import { UpdateTimSchema } from '@/shared/validations/tim.validation';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { resolveDeleteTimUseCase, resolveGetTimUseCase, resolveUpdateTimUseCase } from '@/application/composition/tim';
import { ValidationError } from '@/application/errors/ValidationError';
import { ok } from '@/interface-adapters/http/api-response';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { isKepalaOrUmum } from '@/application/policies/role-policy';
import { canReadTim } from '@/application/policies/access-tim-policy';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { prisma } from '@/infrastructure/database/prisma/client';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { unwrap } from '@/interface-adapters/http/unwrap';

type Params = { params: Promise<{ id: string }> };

// GET /api/v1/tim/:id
/** GET — Detail satu resource. */
export async function GET(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    // Scope sama dengan daftar tim; di luar scope dibalas 404 agar keberadaan tim tidak bocor.
    // GET murni baca, jadi tidak ada invalidasi cache di sini.
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId || !(await canReadTim(prisma, pegawaiId, id))) {
      throw new NotFoundError('Tim not found');
    }

    const useCase = resolveGetTimUseCase();
    const result = unwrap(await useCase.execute({ id }));

    return ok(result.tim.toJSON());
  });
}

// PATCH /api/v1/tim/:id
/** PATCH — Memperbarui resource. Hanya Kepala dan UMUM yang diizinkan mengubah tim. */
export async function PATCH(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Gate: hanya KEPALA dan UMUM yang boleh mengubah tim
    if (!isKepalaOrUmum(session)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const validation = UpdateTimSchema.safeParse(body);

    if (!validation.success) {
      throw new ValidationError('Validation failed', validation.error.errors);
    }

    const useCase = resolveUpdateTimUseCase();
    const result = unwrap(await useCase.execute({ id, data: validation.data }));


    return ok(result.tim.toJSON());
  });
}

// DELETE /api/v1/tim/:id
/** DELETE — Menghapus resource (soft delete bila berlaku). Hanya Kepala dan UMUM yang diizinkan menghapus tim. */
export async function DELETE(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Gate: hanya KEPALA dan UMUM yang boleh menghapus tim
    if (!isKepalaOrUmum(session)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const useCase = resolveDeleteTimUseCase();
    const result = unwrap(await useCase.execute({ id }));


    await invalidatePlanningViews();

    return ok(null);
  });
}
