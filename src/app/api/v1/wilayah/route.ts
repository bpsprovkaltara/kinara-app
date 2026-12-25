/**
 * Modul: API: /api/v1/wilayah
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { CreateWilayahSchema, WilayahListQuerySchema } from '@/shared/validations/wilayah.validation';
import { isKepalaOrUmum } from '@/application/policies/role-policy';
import {
  resolveCreateWilayahUseCase,
  resolveListWilayahUseCase,
} from '@/application/composition/wilayah';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok, created } from '@/interface-adapters/http/api-response';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';

/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  return withErrorMapping(async () => {
    const sp = request.nextUrl.searchParams;
    const query = WilayahListQuerySchema.safeParse({
      jenis: sp.get('jenis') || undefined,
      parentId: sp.get('parentId') || undefined,
      search: sp.get('search') || undefined,
      page: sp.get('page') || undefined,
      limit: sp.get('limit') || undefined,
    });
    if (!query.success) {
      throw new ValidationError('Validation failed', query.error.errors);
    }

    const result = unwrap(await resolveListWilayahUseCase().execute(query.data));

    return ok(result.data.map((w) => w.toJSON()), { total: result.total });
  });
}

/** POST — Membuat resource. */
export async function POST(request: NextRequest) {
  const session = await auth();
  const auditorDenial = auditorWriteDenial(session);
  if (auditorDenial) return auditorDenial;
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  return withErrorMapping(async () => {
    if (!isKepalaOrUmum(session)) throw new AuthorizationError('Forbidden');

    const v = CreateWilayahSchema.safeParse(await request.json());
    if (!v.success) {
      throw new ValidationError('Validation failed', v.error.errors);
    }

    const result = unwrap(await resolveCreateWilayahUseCase().execute(v.data));

    return created(result.wilayah?.toJSON());
  });
}
