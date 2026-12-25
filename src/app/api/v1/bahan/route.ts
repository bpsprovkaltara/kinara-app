/**
 * Modul: API: /api/v1/bahan
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 *   - GET meneruskan scope dan viewerPegawaiId agar bahan PERSONAL hanya terlihat oleh pembuatnya.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import { auditorWriteDenial } from '@/interface-adapters/http/auditor-write-denial';
import { BahanListQuerySchema, CreateBahanSchema } from '@/shared/validations/bahan.validation';
import { resolveCreateBahanUseCase, resolveListBahanUseCase } from '@/application/composition/bahan';
import { buildPaginationMeta } from '@/shared/utils/pagination';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok, created } from '@/interface-adapters/http/api-response';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { ValidationError } from '@/application/errors/ValidationError';
import { invalidateSearch } from '@/infrastructure/cache/api-cache-invalidation';

/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const sp = request.nextUrl.searchParams;
    const query = BahanListQuerySchema.safeParse({
      unitKerjaId: sp.get('unitKerjaId') || undefined,
      tag: sp.get('tag') || undefined,
      search: sp.get('search') || undefined,
      page: sp.get('page') || undefined,
      limit: sp.get('limit') || undefined,
      scope: sp.get('scope') || undefined,
    });
    if (!query.success) {
      throw new ValidationError('Validation failed', query.error.errors);
    }

    // Teruskan pegawaiId viewer agar bahan PERSONAL hanya terlihat oleh pembuatnya.
    const viewerPegawaiId = getPegawaiIdFromSession(session) ?? undefined;

    const useCase = resolveListBahanUseCase();
    const result = unwrap(await useCase.execute({ ...query.data, viewerPegawaiId }));

    return ok(result.data.map((b) => b.toJSON()), {
      total: result.total,
      pagination: buildPaginationMeta({
        page: query.data.page,
        limit: query.data.limit,
        total: result.total,
      }),
    });
  });
}

/** POST — Membuat resource. */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    const auditorDenial = auditorWriteDenial(session);
    if (auditorDenial) return auditorDenial;
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const v = CreateBahanSchema.safeParse(body);
    if (!v.success) {
      throw new ValidationError('Validation failed', v.error.errors);
    }

    const useCase = resolveCreateBahanUseCase();
    // createdById = ID Pegawai (bukan session.user.id): filter PERSONAL dan policy bahan membandingkan dengan pegawaiId.
    const result = unwrap(await useCase.execute({ ...v.data, createdById: getPegawaiIdFromSession(session) ?? undefined }));
    await invalidateSearch();

    return created(result.bahan?.toJSON());
  });
}
