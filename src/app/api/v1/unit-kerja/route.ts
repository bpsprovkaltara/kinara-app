/**
 * API Route: Unit Kerja
 *
 * Handles list and create operations for unit kerja.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaUnitKerjaRepository } from '@/infrastructure/database/repositories/PrismaUnitKerjaRepository';
import { CreateUnitKerjaUseCase } from '@/core/use-cases/unit-kerja/CreateUnitKerja';
import { CreateUnitKerjaSchema, UnitKerjaListQuerySchema } from '@/shared/validations/unit-kerja.validation';
import { auth } from '@/infrastructure/auth/auth';
import { getCachedUnitKerja } from '@/application/services/cached-data-service';
import { invalidateReferenceData } from '@/infrastructure/cache/api-cache-invalidation';
import { buildPaginationMeta } from '@/shared/utils/pagination';

// GET /api/v1/unit-kerja - List unit kerja
/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  try {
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
      return NextResponse.json(
        { error: 'Validation failed', details: query.error.errors },
        { status: 400 },
      );
    }

    const { search, page, limit } = query.data;
    const { data, total } = await getCachedUnitKerja({ name: search, page, limit });

    return NextResponse.json({
      success: true,
      data,
      total,
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (error) {
    console.error('Error fetching unit kerja:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/v1/unit-kerja - Create new unit kerja
/** POST — Membuat resource. */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const validation = CreateUnitKerjaSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    const repository = new PrismaUnitKerjaRepository(prisma);
    const useCase = new CreateUnitKerjaUseCase(repository);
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
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    await invalidateReferenceData(['UNIT_KERJA']);

    return NextResponse.json(
      { success: true, data: result.unitKerja?.toJSON() },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating unit kerja:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
