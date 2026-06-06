/**
 * API Route: RK Ketua
 *
 * Handles CRUD operations for RK Ketua (Rencana Kerja Ketua).
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaRKKetuaRepository } from '@/infrastructure/database/repositories/PrismaRKKetuaRepository';
import { CreateRKKetuaUseCase } from '@/core/use-cases/rk-ketua/CreateRKKetua';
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
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const query = parseListQuery(request.nextUrl.searchParams);
    if (!query.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: query.error.errors },
        { status: 400 },
      );
    }

    const { page = 1, limit = 20, ...filters } = query.data;

    const repository = new PrismaRKKetuaRepository(prisma);
    const scope = buildRKKetuaListScope(session);
    const [data, total] = await Promise.all([
      repository.findAllInScope({ ...filters, page, limit }, scope),
      repository.countInScope(filters, scope),
    ]);

    return NextResponse.json({
      success: true,
      data: data.map((item) => item.toJSON()),
      total,
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (error) {
    console.error('Error fetching RK Ketua:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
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
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const validation = CreateRKKetuaSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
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
      return NextResponse.json(
        { error: 'Forbidden: Hanya PPK atau Ketua Tim yang dapat membuat Rencana Kinerja Ketua' },
        { status: 403 }
      );
    }

    // PPK langsung DISETUJUI; ketua tim mulai dari DRAFT
    const statusOverride = isPPK ? 'DISETUJUI' : 'DRAFT';
    const dataWithStatus = { ...validation.data, status: statusOverride };

    const repository = new PrismaRKKetuaRepository(prisma);
    const useCase = new CreateRKKetuaUseCase(repository);
    const result = await useCase.execute(dataWithStatus);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    await invalidatePlanningViews();

    return NextResponse.json(
      {
        success: true,
        data: result.rkKetua?.toJSON(),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating RK Ketua:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
