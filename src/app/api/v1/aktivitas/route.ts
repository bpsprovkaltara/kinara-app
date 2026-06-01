/**
 * Modul: API: /api/v1/aktivitas
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@/infrastructure/database/prisma/generated-client';
import { prisma } from '@/infrastructure/database/prisma/client';
import { PrismaAktivitasRepository } from '@/infrastructure/database/repositories/PrismaAktivitasRepository';
import { CreateAktivitasUseCase } from '@/core/use-cases/aktivitas/CreateAktivitas';
import { AktivitasListQuerySchema, createAktivitasSchema } from '@/shared/validations/aktivitas.validation';
import { auth } from '@/infrastructure/auth/auth';
import { getPegawaiIdFromSession } from '@/shared/utils/check-authorization';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { buildPaginationMeta } from '@/shared/utils/pagination';
import { buildAktivitasListScope } from '@/shared/utils/api-list-scope';
import { toAktivitasListItemDto } from './aktivitas-list.dto';

function parseListQuery(searchParams: URLSearchParams) {
  return AktivitasListQuerySchema.safeParse({
    rkAnggotaId: searchParams.get('rkAnggotaId') || undefined,
    kegiatanId: searchParams.get('kegiatanId') || undefined,
    status: searchParams.get('status') || undefined,
    page: searchParams.get('page') || undefined,
    limit: searchParams.get('limit') || undefined,
  });
}

/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const query = parseListQuery(request.nextUrl.searchParams);
    if (!query.success) {
      return NextResponse.json(
        { error: 'Invalid filters', details: query.error.errors },
        { status: 400 },
      );
    }
    const { rkAnggotaId, kegiatanId, status, page, limit } = query.data;

    const filters: Prisma.AktivitasWhereInput = {
      ...(rkAnggotaId ? { rkAnggotaId } : {}),
      ...(kegiatanId ? { kegiatanId } : {}),
      ...(status ? { status } : {}),
      deletedAt: null,
    };
    const where: Prisma.AktivitasWhereInput = {
      AND: [filters, buildAktivitasListScope(session)],
    };

    const [data, total] = await Promise.all([
      prisma.aktivitas.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          rkAnggotaId: true,
          kegiatanId: true,
          siklusId: true,
          kategoriPekerjaanId: true,
          code: true,
          name: true,
          description: true,
          status: true,
          origin: true,
          approvalStatus: true,
          tipePeriode: true,
          jenisAktivitas: true,
          jumlahTarget: true,
          satuanTarget: true,
          buktiUrl: true,
          buktiFilePath: true,
          startDate: true,
          dueDate: true,
          completedAt: true,
          sortOrder: true,
          createdAt: true,
          updatedAt: true,
          rkAnggota: {
            select: {
              id: true,
              code: true,
              name: true,
              proyekId: true,
              anggota: {
                where: { deletedAt: null },
                select: {
                  pegawaiId: true,
                  pegawai: { select: { id: true, namaLengkap: true, nip: true } },
                },
              },
            },
          },
          kegiatan: {
            select: { id: true, code: true, name: true, proyekId: true },
          },
        },
      }),
      prisma.aktivitas.count({ where }),
    ]);

    return NextResponse.json({
      success: true,
      data: data.map(toAktivitasListItemDto),
      total,
      pagination: buildPaginationMeta({ page, limit, total }),
    });
  } catch (error) {
    console.error('Error fetching aktivitas:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/** POST — Membuat resource. */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const body = await request.json();
    const v = createAktivitasSchema.safeParse(body);
    if (!v.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: v.error.errors },
        { status: 400 },
      );
    }

    const { evaluateCreateAktivitasAccess } = await import('@/application/policies/access-aktivitas-policy');
    const decision = await evaluateCreateAktivitasAccess(prisma, pegawaiId, v.data.rkAnggotaId);
    if (!decision.allowed) {
      return NextResponse.json({ error: decision.reason || 'Forbidden' }, { status: 403 });
    }

    const repository = new PrismaAktivitasRepository(prisma);
    const useCase = new CreateAktivitasUseCase(repository);
    const { startDate, dueDate, ...rest } = v.data;
    const result = await useCase.execute({
      ...rest,
      startDate: startDate ? new Date(startDate) : undefined,
      dueDate: dueDate ? new Date(dueDate) : undefined,
    });
    if (!result.success) return NextResponse.json({ error: result.error }, { status: 400 });

    await invalidatePlanningViews();

    return NextResponse.json(
      { success: true, data: result.aktivitas?.toJSON() },
      { status: 201 },
    );
  } catch (error) {
    console.error('Error creating aktivitas:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
