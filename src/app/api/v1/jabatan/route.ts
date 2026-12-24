/**
 * Modul: API: /api/v1/jabatan
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { CreateJabatanSchema, JabatanListQuerySchema } from '@/shared/validations/jabatan.validation';
import { isKepalaOrUmum } from '@/application/policies/role-policy';
import {
  resolveCreateJabatanUseCase,
  resolveListJabatanUseCase,
} from '@/application/composition/jabatan';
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
    const query = JabatanListQuerySchema.safeParse({
      search: sp.get('search') || undefined,
      jenisJabatan: sp.get('jenisJabatan') || undefined,
      isActive: sp.get('isActive') || undefined,
      page: sp.get('page') || undefined,
      limit: sp.get('limit') || undefined,
    });
    if (!query.success) {
      throw new ValidationError('Validation failed', query.error.errors);
    }

    const result = unwrap(await resolveListJabatanUseCase().execute(query.data));

    return ok(result.data.map((j) => j.toJSON()), { total: result.total });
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

    const v = CreateJabatanSchema.safeParse(await request.json());
    if (!v.success) {
      throw new ValidationError('Validation failed', v.error.errors);
    }

    const result = unwrap(await resolveCreateJabatanUseCase().execute(v.data));

    return created(result.jabatan?.toJSON());
  });
}
