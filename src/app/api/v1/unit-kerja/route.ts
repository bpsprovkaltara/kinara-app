/**
 * API Route: Unit Kerja
 *
 * Handles list and create operations for unit kerja.
 */

import { NextRequest, NextResponse } from 'next/server';
import { resolveCreateUnitKerjaUseCase } from '@/application/composition/unit-kerja';
import { ValidationError } from '@/application/errors/ValidationError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok, created } from '@/interface-adapters/http/api-response';
import { CreateUnitKerjaSchema, UnitKerjaListQuerySchema } from '@/shared/validations/unit-kerja.validation';
import { auth } from '@/infrastructure/auth/auth';
import { getCachedUnitKerja } from '@/application/services/cached-data-service';
import { invalidateReferenceData } from '@/infrastructure/cache/api-cache-invalidation';
import { buildPaginationMeta } from '@/shared/utils/pagination';

// GET /api/v1/unit-kerja - List unit kerja
/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const query = UnitKerjaListQuerySchema.safeParse({
      search: request.nextUrl.searchParams.get('search') || undefined,
      page: request.nextUrl.searchParams.get('page') || undefined,
      limit: request.nextUrl.searchParams.get('limit') || undefined,
    });
    if (!query.success) {
      throw new ValidationError('Validation failed', query.error.errors);
    }

    const { search, page, limit } = query.data;
    const { data, total } = await getCachedUnitKerja({ name: search, page, limit });

    return ok(data, {
      total,
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  });
}

// POST /api/v1/unit-kerja - Create new unit kerja
/** POST — Membuat resource. */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const validation = CreateUnitKerjaSchema.safeParse(body);

    if (!validation.success) {
      throw new ValidationError('Validation failed', validation.error.errors);
    }

    const useCase = resolveCreateUnitKerjaUseCase();
    const result = await useCase.execute({
      name: validation.data.name,
      code: validation.data.code,
      sortOrder: validation.data.sortOrder,
      kepalaId: validation.data.kepalaId ?? undefined,
      slug: validation.data.slug ?? undefined,
      logo: validation.data.logo ?? undefined,
      address: validation.data.address ?? undefined,
      phone: validation.data.phone ?? undefined,
      email: validation.data.email ?? undefined,
      timezone: validation.data.timezone ?? undefined,
      createdById: session.user.id,
    });

    if (!result.success) {
      throw new ValidationError(result.error ?? 'Gagal membuat unit kerja');
    }

    await invalidateReferenceData(['UNIT_KERJA']);

    return created(result.unitKerja?.toJSON());
  });
}
