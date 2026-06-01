/**
 * API Route: Pegawai
 *
 * Handles list and create operations for Pegawai.
 * Authorization: PPK or ADMIN_HR role required.
 */

import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@/infrastructure/database/prisma/generated-client';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaPegawaiRepository } from '@/infrastructure/database/repositories/PrismaPegawaiRepository';
import { CreatePegawaiUseCase } from '@/core/use-cases/pegawai/CreatePegawai';
import { createPegawaiSchema, pegawaiFilterSchema } from '@/shared/validations/pegawai.validation';
import { auth } from '@/infrastructure/auth/auth';
import { invalidateDashboardAndSearch } from '@/infrastructure/cache/api-cache-invalidation';
import { buildPaginationMeta } from '@/shared/utils/pagination';
import { buildPegawaiListScope } from '@/shared/utils/api-list-scope';
import { toPegawaiListItemDto } from './pegawai-list.dto';

function hasAdminRole(session: any): boolean {
  const role = session?.user?.pegawai?.role;
  return role === 'PPK' || role === 'ADMIN_HR';
}

function canListPegawai(session: any): boolean {
  const role = session?.user?.pegawai?.role;
  return ['PPK', 'ADMIN_HR', 'ATASAN'].includes(role);
}

// GET /api/v1/pegawai - List pegawai with pagination
/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!canListPegawai(session)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const searchParams = request.nextUrl.searchParams;
    const filterInput = {
      unitKerjaId: searchParams.get('unitKerjaId') || undefined,
      status: searchParams.get('status') || undefined,
      jenisJabatan: searchParams.get('jenisJabatan') || undefined,
      search: searchParams.get('search') || undefined,
      page: searchParams.get('page') || undefined,
      limit: searchParams.get('limit') || undefined,
    };

    const validation = pegawaiFilterSchema.safeParse(filterInput);
    if (!validation.success) {
      return NextResponse.json(
        { error: 'Invalid filters', details: validation.error.errors },
        { status: 400 }
      );
    }

    const { page, limit } = validation.data;
    const filters: Prisma.PegawaiWhereInput = {
      ...(validation.data.unitKerjaId ? { unitKerjaId: validation.data.unitKerjaId } : {}),
      ...(validation.data.status ? { status: validation.data.status } : {}),
      ...(validation.data.jenisJabatan ? { jenisJabatan: validation.data.jenisJabatan } : {}),
      ...(validation.data.search
        ? {
            OR: [
              { namaLengkap: { contains: validation.data.search, mode: 'insensitive' } },
              { nip: { contains: validation.data.search, mode: 'insensitive' } },
              { nipBps: { contains: validation.data.search, mode: 'insensitive' } },
              { email: { contains: validation.data.search, mode: 'insensitive' } },
            ],
          }
        : {}),
      deletedAt: null,
    };
    const where: Prisma.PegawaiWhereInput = {
      AND: [filters, buildPegawaiListScope(session)],
    };

    const [data, total] = await Promise.all([
      prisma.pegawai.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          userId: true,
          unitKerjaId: true,
          role: true,
          nip: true,
          nipBps: true,
          namaLengkap: true,
          email: true,
          nomorHp: true,
          jabatan: true,
          jenisJabatan: true,
          golongan: true,
          eselon: true,
          atasanId: true,
          tanggalMasuk: true,
          status: true,
          foto: true,
          createdAt: true,
          updatedAt: true,
          unitKerja: { select: { id: true, name: true, code: true } },
          user: { select: { id: true, email: true, name: true, isActive: true } },
          atasan: { select: { id: true, namaLengkap: true, jabatan: true } },
        },
      }),
      prisma.pegawai.count({ where }),
    ]);

    return NextResponse.json({
      success: true,
      data: data.map(toPegawaiListItemDto),
      total,
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (error) {
    console.error('Error fetching pegawai:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/v1/pegawai - Create new pegawai with user account
/** POST — Membuat resource. */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!hasAdminRole(session)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await request.json();
    const validation = createPegawaiSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    const repository = new PrismaPegawaiRepository(prisma);
    const useCase = new CreatePegawaiUseCase(repository);
    const result = await useCase.execute(validation.data);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    await invalidateDashboardAndSearch();

    return NextResponse.json(
      {
        success: true,
        data: result.pegawai?.toJSON(),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating pegawai:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
