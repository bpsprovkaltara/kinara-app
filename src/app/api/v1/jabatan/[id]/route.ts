/**
 * Modul: API: /api/v1/jabatan/[id]
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { UpdateJabatanSchema } from '@/shared/validations/jabatan.validation';
import { isKepalaOrUmum } from '@/application/policies/role-policy';
import {
  resolveGetJabatanUseCase,
  resolveUpdateJabatanUseCase,
  resolveDeleteJabatanUseCase,
} from '@/application/composition/jabatan';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok, noContent } from '@/interface-adapters/http/api-response';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';

type Params = { params: Promise<{ id: string }> };

/** GET — Detail satu resource. */
export async function GET(_req: NextRequest, { params }: Params) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  return withErrorMapping(async () => {
    const { id } = await params;
    const result = unwrap(await resolveGetJabatanUseCase().execute(id));
    return ok(result.jabatan?.toJSON());
  });
}

/** PATCH — Memperbarui resource. */
export async function PATCH(request: NextRequest, { params }: Params) {
  const session = await auth();
  const auditorDenial = auditorWriteDenial(session);
  if (auditorDenial) return auditorDenial;
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  return withErrorMapping(async () => {
    if (!isKepalaOrUmum(session)) throw new AuthorizationError('Forbidden');

    const { id } = await params;
    const v = UpdateJabatanSchema.safeParse(await request.json());
    if (!v.success) {
      throw new ValidationError('Validation failed', v.error.errors);
    }
    const result = unwrap(await resolveUpdateJabatanUseCase().execute(id, v.data));
    return ok(result.jabatan?.toJSON());
  });
}

/** DELETE — Menghapus resource (soft delete bila berlaku). */
export async function DELETE(_req: NextRequest, { params }: Params) {
  const session = await auth();
  const auditorDenial = auditorWriteDenial(session);
  if (auditorDenial) return auditorDenial;
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  return withErrorMapping(async () => {
    if (!isKepalaOrUmum(session)) throw new AuthorizationError('Forbidden');

    const { id } = await params;
    unwrap(await resolveDeleteJabatanUseCase().execute(id));
    return noContent();
  });
}
