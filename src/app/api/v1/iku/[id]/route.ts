/**
 * API Route: IKU (Indikator Kinerja Utama) - Single Item
 *
 * Handles get, update, and delete operations for a single IKU.
 */

import { NextRequest, NextResponse } from 'next/server';
import { IKUIdSchema, UpdateIKUSchema } from '@/shared/validations/iku.validation';
import { auth } from '@/infrastructure/auth/auth';
import { resolveDeleteIKUUseCase, resolveGetIKUUseCase, resolveUpdateIKUUseCase } from '@/application/composition/iku';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { ok } from '@/interface-adapters/http/api-response';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';

function hasAdminRole(session: any): boolean {
  const role = session?.user?.pegawai?.role;
  return role === 'PPK';
}

// GET /api/v1/iku/[id] - Get single IKU
/** GET — Detail satu resource. */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasAdminRole(session)) {
      throw new AuthorizationError('Forbidden');
    }

    const { id } = await params;
    const validation = IKUIdSchema.safeParse({ id });
    if (!validation.success) {
      throw new ValidationError('Invalid ID', validation.error.errors);
    }

    const useCase = resolveGetIKUUseCase();
    const result = await useCase.execute({ id });

    if (!result.ok) {
      throw result.error;
    }

    await invalidatePlanningViews();

    return ok(result.value.iku.toJSON());
  });
}

// PATCH /api/v1/iku/[id] - Update IKU
/** PATCH — Memperbarui resource. */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasAdminRole(session)) {
      throw new AuthorizationError('Forbidden');
    }

    const { id } = await params;
    const idValidation = IKUIdSchema.safeParse({ id });
    if (!idValidation.success) {
      throw new ValidationError('Invalid ID', idValidation.error.errors);
    }

    const body = await request.json();
    const validation = UpdateIKUSchema.safeParse(body);

    if (!validation.success) {
      throw new ValidationError('Validation failed', validation.error.errors);
    }

    const useCase = resolveUpdateIKUUseCase();
    const result = await useCase.execute({
      id,
      data: validation.data,
    });

    if (!result.ok) {
      throw result.error;
    }

    return ok(result.value.iku.toJSON());
  });
}

// DELETE /api/v1/iku/[id] - Soft delete IKU
/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasAdminRole(session)) {
      throw new AuthorizationError('Forbidden');
    }

    const { id } = await params;
    const validation = IKUIdSchema.safeParse({ id });
    if (!validation.success) {
      throw new ValidationError('Invalid ID', validation.error.errors);
    }

    const useCase = resolveDeleteIKUUseCase();
    const result = await useCase.execute({ id });

    if (!result.ok) {
      throw result.error;
    }

    await invalidatePlanningViews();

    return ok(null, { message: 'IKU deleted successfully' });
  });
}
