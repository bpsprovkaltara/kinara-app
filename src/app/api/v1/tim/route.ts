/**
 * API Route: Tim
 *
 * Handles CRUD operations for tim (teams) following Clean Architecture.
 */

import { NextRequest, NextResponse } from 'next/server';
import { CreateTimSchema, TimListQuerySchema } from '@/shared/validations/tim.validation';
import { auth } from '@/infrastructure/auth/auth';
import { ValidationError } from '@/application/errors/ValidationError';
import { resolveCreateTimUseCase, resolveListTimUseCase } from '@/application/composition/tim';
import { created, ok } from '@/interface-adapters/http/api-response';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { hasAdminRole } from '@/shared/utils/has-admin-role';
import { buildPaginationMeta } from '@/shared/utils/pagination';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';

function getScopedTimFilters(session: any) {
  const role = session?.user?.pegawai?.role;
  if (role === 'PPK' || role === 'ADMIN_HR') return {};
  if (role === 'ATASAN') {
    return { unitKerjaId: session?.user?.pegawai?.unitKerja?.id ?? '__no_unit_kerja__' };
  }
  return { anggotaPegawaiId: getPegawaiIdFromSession(session) ?? '__no_pegawai__' };
}

// GET /api/v1/tim - List all tim with relations
/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const query = TimListQuerySchema.safeParse({
      search: request.nextUrl.searchParams.get('search') || undefined,
      ketuaPegawaiId: request.nextUrl.searchParams.get('ketuaPegawaiId') || undefined,
      isActive: request.nextUrl.searchParams.get('isActive') || undefined,
      page: request.nextUrl.searchParams.get('page') || undefined,
      limit: request.nextUrl.searchParams.get('limit') || undefined,
    });
    if (!query.success) {
      throw new ValidationError('Invalid filters', query.error.errors);
    }

    const { search, ketuaPegawaiId, isActive, page, limit } = query.data;
    const useCase = resolveListTimUseCase();
    const result = unwrap(await useCase.execute({
      filters: {
        name: search,
        ketuaPegawaiId,
        isActive,
        page,
        limit,
        ...getScopedTimFilters(session),
      },
    }));


    return ok(result.data.map((tim) => tim.toJSON()), {
      total: result.total,
      pagination: buildPaginationMeta({ page, limit, total: result.total }),
    });
  });
}

// POST /api/v1/tim - Create new tim
/** POST — Membuat resource. Hanya PPK dan ADMIN_HR yang diizinkan membuat tim. */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Gate: hanya PPK dan ADMIN_HR yang boleh membuat tim
    if (!hasAdminRole(session)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const validation = CreateTimSchema.safeParse(body);

    if (!validation.success) {
      throw new ValidationError('Validation failed', validation.error.errors);
    }

    const useCase = resolveCreateTimUseCase();
    const result = unwrap(await useCase.execute(validation.data));


    await invalidatePlanningViews();

    return created(result.tim.toJSON());
  });
}
