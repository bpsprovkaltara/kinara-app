/**
 * Modul: API: /api/v1/wilayah/[id]
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { UpdateWilayahSchema } from '@/shared/validations/wilayah.validation';
import { isKepalaOrUmum } from '@/application/policies/role-policy';
import {
  resolveGetWilayahUseCase,
  resolveUpdateWilayahUseCase,
  resolveDeleteWilayahUseCase,
} from '@/application/composition/wilayah';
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
    const result = unwrap(await resolveGetWilayahUseCase().execute(id));
    return ok(result.wilayah?.toJSON());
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
    const v = UpdateWilayahSchema.safeParse(await request.json());
    if (!v.success) {
      throw new ValidationError('Validation failed', v.error.errors);
    }
    const result = unwrap(await resolveUpdateWilayahUseCase().execute(id, v.data));
    return ok(result.wilayah?.toJSON());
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
    unwrap(await resolveDeleteWilayahUseCase().execute(id));
    return noContent();
  });
}
