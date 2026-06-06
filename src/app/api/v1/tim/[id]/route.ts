/**
 * API Route: Tim [id]
 *
 * Handles GET, PATCH, DELETE for a specific tim.
 */

import { NextRequest, NextResponse } from 'next/server';
import { UpdateTimSchema } from '@/shared/validations/tim.validation';
import { auth } from '@/infrastructure/auth/auth';
import { resolveDeleteTimUseCase, resolveGetTimUseCase, resolveUpdateTimUseCase } from '@/application/composition/tim';
import { ValidationError } from '@/application/errors/ValidationError';
import { ok } from '@/interface-adapters/http/api-response';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { hasAdminRole } from '@/shared/utils/has-admin-role';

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
    const useCase = resolveGetTimUseCase();
    const result = await useCase.execute({ id });

    if (!result.ok) {
      throw result.error;
    }

    await invalidatePlanningViews();

    return ok(result.value.tim.toJSON());
  });
}

// PATCH /api/v1/tim/:id
/** PATCH — Memperbarui resource. Hanya PPK dan ADMIN_HR yang diizinkan mengubah tim. */
export async function PATCH(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Gate: hanya PPK dan ADMIN_HR yang boleh mengubah tim
    if (!hasAdminRole(session)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const validation = UpdateTimSchema.safeParse(body);

    if (!validation.success) {
      throw new ValidationError('Validation failed', validation.error.errors);
    }

    const useCase = resolveUpdateTimUseCase();
    const result = await useCase.execute({ id, data: validation.data });

    if (!result.ok) {
      throw result.error;
    }

    return ok(result.value.tim.toJSON());
  });
}

// DELETE /api/v1/tim/:id
/** DELETE — Menghapus resource (soft delete bila berlaku). Hanya PPK dan ADMIN_HR yang diizinkan menghapus tim. */
export async function DELETE(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Gate: hanya PPK dan ADMIN_HR yang boleh menghapus tim
    if (!hasAdminRole(session)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { id } = await params;
    const useCase = resolveDeleteTimUseCase();
    const result = await useCase.execute({ id });

    if (!result.ok) {
      throw result.error;
    }

    await invalidatePlanningViews();

    return ok(null);
  });
}
