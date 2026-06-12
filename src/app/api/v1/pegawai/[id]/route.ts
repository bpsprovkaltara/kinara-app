/**
 * API Route: Pegawai [id]
 *
 * Handles GET, PATCH, DELETE for a specific Pegawai.
 * Authorization: PPK or ADMIN_HR role required.
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  resolveGetPegawaiUseCase,
  resolveUpdatePegawaiUseCase,
  resolveDeletePegawaiUseCase,
} from '@/application/composition/pegawai';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';
import { updatePegawaiSchema } from '@/shared/validations/pegawai.validation';
import { auth } from '@/infrastructure/auth/auth';
import { invalidateDashboardAndSearch } from '@/infrastructure/cache/api-cache-invalidation';

type Params = { params: Promise<{ id: string }> };

function hasAdminRole(session: any): boolean {
  const role = session?.user?.pegawai?.role;
  return role === 'PPK' || role === 'ADMIN_HR';
}

// GET /api/v1/pegawai/:id
/** GET — Detail satu resource. */
export async function GET(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasAdminRole(session)) {
      throw new AuthorizationError('Forbidden');
    }

    const { id } = await params;
    const useCase = resolveGetPegawaiUseCase();
    const result = await useCase.execute({ id });

    if (!result.success) {
      throw new NotFoundError(result.error ?? 'Pegawai tidak ditemukan');
    }

    return ok(result.pegawai?.toJSON());
  });
}

// PATCH /api/v1/pegawai/:id
/** PATCH — Memperbarui resource. */
export async function PATCH(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasAdminRole(session)) {
      throw new AuthorizationError('Forbidden');
    }

    const { id } = await params;
    const body = await request.json();
    const validation = updatePegawaiSchema.safeParse(body);

    if (!validation.success) {
      throw new ValidationError('Validation failed', validation.error.errors);
    }

    const useCase = resolveUpdatePegawaiUseCase();
    const result = await useCase.execute({ id, data: validation.data });

    if (!result.success) {
      throw new ValidationError(result.error ?? 'Gagal memperbarui pegawai');
    }

    await invalidateDashboardAndSearch();

    return ok(result.pegawai?.toJSON());
  });
}

// DELETE /api/v1/pegawai/:id
/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasAdminRole(session)) {
      throw new AuthorizationError('Forbidden');
    }

    const { id } = await params;
    const useCase = resolveDeletePegawaiUseCase();
    const result = await useCase.execute({ id });

    if (!result.success) {
      throw new ValidationError(result.error ?? 'Gagal menghapus pegawai');
    }

    await invalidateDashboardAndSearch();

    return NextResponse.json({ success: true });
  });
}
