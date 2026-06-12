/**
 * API Route: RK Ketua
 *
 * Handles CRUD operations for RK Ketua (Rencana Kerja Ketua).
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import {
  resolveRKKetuaRepository,
  resolveCreateRKKetuaUseCase,
} from '@/application/composition/rk-ketua';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok, created } from '@/interface-adapters/http/api-response';
import { CreateRKKetuaSchema, RKKetuaListQuerySchema } from '@/shared/validations/rk-ketua.validation';
import { auth } from '@/infrastructure/auth/auth';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { buildPaginationMeta } from '@/shared/utils/pagination';
import { buildRKKetuaListScope } from '@/shared/utils/api-list-scope';

function parseListQuery(searchParams: URLSearchParams) {
  return RKKetuaListQuerySchema.safeParse({
    ikuId: searchParams.get('ikuId') || undefined,
    timId: searchParams.get('timId') || undefined,
    page: searchParams.get('page') || undefined,
    limit: searchParams.get('limit') || undefined,
  });
}

// GET /api/v1/rk-ketua - List all RK Ketua
/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const query = parseListQuery(request.nextUrl.searchParams);
    if (!query.success) {
      throw new ValidationError('Validation failed', query.error.errors);
    }

    const { page = 1, limit = 20, ...filters } = query.data;

    const repository = resolveRKKetuaRepository();
    const scope = buildRKKetuaListScope(session);
    const [data, total] = await Promise.all([
      repository.findAllInScope({ ...filters, page, limit }, scope),
      repository.countInScope(filters, scope),
    ]);

    return ok(data.map((item) => item.toJSON()), {
      total,
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  });
}

// POST /api/v1/rk-ketua - Create new RK Ketua
/**
 * POST — Membuat resource.
 *
 * Aturan otorisasi:
 * - PPK: boleh membuat untuk tim mana pun, status otomatis DISETUJUI
 * - Ketua Tim yang bersangkutan: boleh membuat untuk timnya sendiri, status DRAFT
 * - Selain itu: 403 Forbidden
 */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const validation = CreateRKKetuaSchema.safeParse(body);

    if (!validation.success) {
      throw new ValidationError('Validation failed', validation.error.errors);
    }

    const role = (session.user as any)?.pegawai?.role;
    const pegawaiId = (session.user as any)?.pegawai?.id;
    const isPPK = role === 'PPK';

    // Cek apakah user adalah ketua dari tim yang dituju
    const isKetuaOfTim = !isPPK && pegawaiId
      ? !!(await prisma.anggotaTim.findFirst({
          where: {
            timId: validation.data.timId,
            pegawaiId,
            isKetua: true,
            deletedAt: null,
          },
        }))
      : false;

    if (!isPPK && !isKetuaOfTim) {
      throw new AuthorizationError(
        'Forbidden: Hanya PPK atau Ketua Tim yang dapat membuat Rencana Kinerja Ketua',
      );
    }

    // PPK langsung DISETUJUI; ketua tim mulai dari DRAFT
    const statusOverride = isPPK ? 'DISETUJUI' : 'DRAFT';
    const dataWithStatus = { ...validation.data, status: statusOverride };

    const useCase = resolveCreateRKKetuaUseCase();
    const result = await useCase.execute(dataWithStatus);

    if (!result.success) {
      throw new ValidationError(result.error ?? 'Gagal membuat RK Ketua');
    }

    await invalidatePlanningViews();

    return created(result.rkKetua?.toJSON());
  });
}
