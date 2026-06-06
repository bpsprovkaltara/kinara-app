/**
 * API Route: RK Anggota
 *
 * Handles CRUD operations for RK Anggota (Rencana Kerja Anggota).
 */

import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@/infrastructure/database/prisma/generated-client';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaRKAnggotaRepository } from '@/infrastructure/database/repositories/PrismaRKAnggotaRepository';
import { CreateRKAnggotaUseCase } from '@/core/use-cases/rk-anggota/CreateRKAnggota';
import {
  CreateRKAnggotaSchema,
  RKAnggotaListQuerySchema,
} from '@/shared/validations/rk-anggota.validation';
import { auth } from '@/infrastructure/auth/auth';
import { getPegawaiIdFromSession } from '@/shared/utils/check-authorization';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { buildPaginationMeta } from '@/shared/utils/pagination';
import { buildRKAnggotaListScope } from '@/shared/utils/api-list-scope';
import { toRKAnggotaListItemDto } from './rk-anggota-list.dto';

function parseListQuery(searchParams: URLSearchParams) {
  return RKAnggotaListQuerySchema.safeParse({
    proyekId: searchParams.get('proyekId') || undefined,
    pegawaiId: searchParams.get('pegawaiId') || undefined,
    timId: searchParams.get('timId') || undefined,
    search: searchParams.get('search') || undefined,
    status: searchParams.get('status') || undefined,
    page: searchParams.get('page') || undefined,
    limit: searchParams.get('limit') || undefined,
  });
}

// GET /api/v1/rk-anggota - List all RK Anggota
/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const currentPegawaiId = getPegawaiIdFromSession(session);
    if (!currentPegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const query = parseListQuery(request.nextUrl.searchParams);
    if (!query.success) {
      return NextResponse.json(
        { error: 'Invalid filters', details: query.error.errors },
        { status: 400 },
      );
    }
    const { proyekId, pegawaiId: anggotaPegawaiId, timId, search, status, page, limit } = query.data;

    const filters: Prisma.RKAnggotaWhereInput = {
      ...(proyekId ? { proyekId } : {}),
      ...(anggotaPegawaiId
        ? { anggota: { some: { pegawaiId: anggotaPegawaiId, deletedAt: null } } }
        : {}),
      ...(timId ? { proyek: { rkKetua: { timId } } } : {}),
      ...(status ? { status } : {}),
      ...(search
        ? {
            OR: [
              { code: { contains: search, mode: 'insensitive' } },
              { name: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
              { proyek: { code: { contains: search, mode: 'insensitive' } } },
              { proyek: { name: { contains: search, mode: 'insensitive' } } },
              {
                anggota: {
                  some: {
                    deletedAt: null,
                    pegawai: {
                      OR: [
                        { namaLengkap: { contains: search, mode: 'insensitive' } },
                        { nip: { contains: search, mode: 'insensitive' } },
                        { nipBps: { contains: search, mode: 'insensitive' } },
                      ],
                    },
                  },
                },
              },
            ],
          }
        : {}),
      deletedAt: null,
    };
    const where: Prisma.RKAnggotaWhereInput = {
      AND: [filters, buildRKAnggotaListScope(session)],
    };

    const [data, total] = await Promise.all([
      prisma.rKAnggota.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          proyekId: true,
          code: true,
          name: true,
          description: true,
          status: true,
          sortOrder: true,
          createdAt: true,
          updatedAt: true,
          anggota: {
            where: { deletedAt: null },
            select: {
              id: true,
              pegawaiId: true,
              pegawai: {
                select: { id: true, namaLengkap: true, nip: true, jabatan: true },
              },
            },
          },
        },
      }),
      prisma.rKAnggota.count({ where }),
    ]);
    const pagination = buildPaginationMeta({ page, limit, total });

    return NextResponse.json({
      success: true,
      data: data.map(toRKAnggotaListItemDto),
      total,
      pagination,
    });
  } catch (error) {
    console.error('Error fetching RK Anggota:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST /api/v1/rk-anggota - Create new RK Anggota
/** POST — Membuat resource. */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const currentPegawaiId = getPegawaiIdFromSession(session);
    if (!currentPegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    // Cek apakah user adalah admin — admin bypass semua cek akses
    const ADMIN_ROLES = ['PPK', 'ADMIN_HR'];
    const currentPegawai = await prisma.pegawai.findUnique({
      where: { id: currentPegawaiId },
      select: { role: true },
    });
    const isAdminUser = ADMIN_ROLES.includes(currentPegawai?.role ?? '');

    const body = await request.json();
    const validation = CreateRKAnggotaSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: validation.error.errors },
        { status: 400 }
      );
    }

    // Authorization: Check access to the parent Proyek
    const { proyekId, pegawaiIds } = validation.data;

    if (!isAdminUser) {
      // isSelfOnly: user hanya mendaftarkan dirinya sendiri
      const isSelfOnly = pegawaiIds.length === 1 && pegawaiIds[0] === currentPegawaiId;

      if (!isSelfOnly) {
        // Jika bukan self-only, hanya Ketua Tim yang boleh assign anggota lain
        const proyek = await prisma.proyek.findUnique({
          where: { id: proyekId },
          select: {
            rkKetua: {
              select: {
                tim: {
                  select: {
                    anggota: {
                      where: {
                        pegawaiId: currentPegawaiId,
                        isKetua: true,
                        deletedAt: null,
                      },
                    },
                  },
                },
              },
            },
          },
        });

        if (!proyek) {
          return NextResponse.json({ error: 'Proyek not found' }, { status: 404 });
        }

        const isKetua = (proyek.rkKetua?.tim?.anggota?.length ?? 0) > 0;
        if (!isKetua) {
          return NextResponse.json(
            { error: 'Forbidden: Hanya Ketua Tim yang dapat mendaftarkan anggota lain' },
            { status: 403 }
          );
        }
      } else {
        // Self-create: pastikan proyek memang ada
        const proyekExists = await prisma.proyek.findUnique({
          where: { id: proyekId },
          select: { id: true },
        });
        if (!proyekExists) {
          return NextResponse.json({ error: 'Proyek not found' }, { status: 404 });
        }
      }
    } else {
      // Admin: hanya pastikan proyek ada
      const proyekExists = await prisma.proyek.findUnique({
        where: { id: proyekId },
        select: { id: true },
      });
      if (!proyekExists) {
        return NextResponse.json({ error: 'Proyek not found' }, { status: 404 });
      }
    }

    const repository = new PrismaRKAnggotaRepository(prisma);
    const useCase = new CreateRKAnggotaUseCase(repository);
    const result = await useCase.execute(validation.data);

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    await invalidatePlanningViews();

    return NextResponse.json(
      {
        success: true,
        data: result.rkAnggota?.toJSON(),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Error creating RK Anggota:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
