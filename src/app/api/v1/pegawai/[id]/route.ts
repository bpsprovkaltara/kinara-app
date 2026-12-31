/**
 * API Route: Pegawai [id]
 *
 * Handles GET, PATCH, DELETE for a specific Pegawai.
 * Authorization: KEPALA or UMUM role required.
 */

import { NextRequest, NextResponse } from 'next/server';
import {
  resolveGetPegawaiUseCase,
  resolveUpdatePegawaiUseCase,
  resolveDeletePegawaiUseCase,
} from '@/application/composition/pegawai';
import { revokeIneligibleDriveConnections } from '@/application/composition/google-drive';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { NotFoundError } from '@/application/errors/NotFoundError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok } from '@/interface-adapters/http/api-response';
import { menaraReadOnlyUpdatePegawaiSchema, updatePegawaiSchema } from '@/shared/validations/pegawai.validation';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { invalidateDashboardAndSearch } from '@/infrastructure/cache/api-cache-invalidation';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { assertCanManageRoles, isKepalaOrUmum } from '@/application/policies/role-policy';
import { isMenaraReadOnly } from '@/shared/config/menara-feature';

type Params = { params: Promise<{ id: string }> };

// GET /api/v1/pegawai/:id
/** GET — Detail satu resource. */
export async function GET(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!isKepalaOrUmum(session)) {
      throw new AuthorizationError('Forbidden');
    }

    const { id } = await params;
    const useCase = resolveGetPegawaiUseCase();
    const result = unwrap(await useCase.execute({ id }));


    return ok(result.pegawai?.toJSON());
  });
}

// PATCH /api/v1/pegawai/:id
/** PATCH — Memperbarui resource. */
export async function PATCH(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!isKepalaOrUmum(session)) {
      throw new AuthorizationError('Forbidden');
    }

    const { id } = await params;
    const body = await request.json();
    const schema = isMenaraReadOnly() ? menaraReadOnlyUpdatePegawaiSchema : updatePegawaiSchema;
    const validation = schema.safeParse(body);

    if (!validation.success) {
      throw new ValidationError('Validation failed', validation.error.errors);
    }

    const { pegawai: target } = unwrap(await resolveGetPegawaiUseCase().execute({ id }));
    assertCanManageRoles(session, target.role, validation.data.role);

    const useCase = resolveUpdatePegawaiUseCase();
    const result = unwrap(await useCase.execute({ id, data: validation.data }));
    if ('status' in validation.data) await revokeIneligibleDriveConnections();


    await invalidateDashboardAndSearch();

    return ok(result.pegawai?.toJSON());
  });
}

// DELETE /api/v1/pegawai/:id
/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(request: NextRequest, { params }: Params) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!isKepalaOrUmum(session)) {
      throw new AuthorizationError('Forbidden');
    }

    if (isMenaraReadOnly()) throw new AuthorizationError('Data pegawai dikelola melalui Menara');
    const { id } = await params;
    const { pegawai: target } = unwrap(await resolveGetPegawaiUseCase().execute({ id }));
    assertCanManageRoles(session, target.role);
    unwrap(await resolveDeletePegawaiUseCase().execute({ id }));
    await revokeIneligibleDriveConnections();
    await invalidateDashboardAndSearch();
    return NextResponse.json({ success: true });
  });
}
