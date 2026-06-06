/**
 * Modul: API: /api/v1/kegiatan
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@/infrastructure/database/prisma/generated-client';
import { auth } from '@/infrastructure/auth/auth';
import { CreateKegiatanSchema, KegiatanListQuerySchema } from '@/shared/validations/kegiatan.validation';
import { resolveCreateKegiatanUseCase } from '@/application/composition/kegiatan';
import { getPegawaiIdFromSession } from '@/shared/utils/check-authorization';
import { evaluateKegiatanAccessPolicy } from '@/application/policies/access-kegiatan-policy';
import { prisma } from '@/infrastructure/database/prisma/client';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { buildPaginationMeta } from '@/shared/utils/pagination';
import { buildKegiatanListScope } from '@/shared/utils/api-list-scope';
import { toKegiatanListItemDto } from './kegiatan-list.dto';

function parseListQuery(searchParams: URLSearchParams) {
  return KegiatanListQuerySchema.safeParse({
    proyekId: searchParams.get('proyekId') || undefined,
    timId: searchParams.get('timId') || undefined,
    search: searchParams.get('search') || undefined,
    page: searchParams.get('page') || undefined,
    limit: searchParams.get('limit') || undefined,
  });
}

/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const query = parseListQuery(request.nextUrl.searchParams);
    if (!query.success) {
      return NextResponse.json(
        { error: 'Invalid filters', details: query.error.errors },
        { status: 400 },
      );
    }
    const { proyekId, timId, search, page, limit } = query.data;

    const filters: Prisma.KegiatanWhereInput = {
      ...(proyekId ? { proyekId } : {}),
      ...(timId ? { proyek: { rkKetua: { timId } } } : {}),
      ...(search
        ? {
            OR: [
              { code: { contains: search, mode: 'insensitive' } },
              { name: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
      deletedAt: null,
    };
    const where: Prisma.KegiatanWhereInput = {
      AND: [filters, buildKegiatanListScope(session)],
    };

    const [data, total] = await Promise.all([
      prisma.kegiatan.findMany({
        where,
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          proyekId: true,
          code: true,
          name: true,
          description: true,
          lokasi: true,
          output: true,
          metode: true,
          catatan: true,
          startDate: true,
          endDate: true,
          sortOrder: true,
          createdAt: true,
          updatedAt: true,
          proyek: { select: { id: true, code: true, name: true } },
          _count: {
            select: {
              aktivitas: {
                where: { deletedAt: null },
              },
            },
          },
        },
      }),
      prisma.kegiatan.count({ where }),
    ]);

    return NextResponse.json({
      success: true,
      data: data.map(toKegiatanListItemDto),
      total,
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (error) {
    console.error('Error listing kegiatan:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/** POST — Membuat resource. */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const v = CreateKegiatanSchema.safeParse(body);
    if (!v.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: v.error.errors },
        { status: 400 },
      );
    }

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const decision = await evaluateKegiatanAccessPolicy(prisma, pegawaiId, v.data.proyekId);
    if (!decision.allowed) {
      return NextResponse.json({ error: decision.reason || 'Forbidden' }, { status: 403 });
    }

    const useCase = resolveCreateKegiatanUseCase();
    const result = await useCase.execute(v.data);
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });
    await invalidatePlanningViews();

    return NextResponse.json({ success: true, data: result.kegiatan?.toJSON() }, { status: 201 });
  } catch (error) {
    console.error('Error creating kegiatan:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
