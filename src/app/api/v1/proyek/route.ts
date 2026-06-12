/**
 * API Route: Proyek
 *
 * Handles CRUD operations for Proyek (Projects).
 */

import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@/infrastructure/database/prisma/generated-client';
import { prisma } from '@/infrastructure/database/prisma/client';
import { resolveCreateProyekUseCase } from '@/application/composition/proyek';
import { ValidationError } from '@/application/errors/ValidationError';
import { AuthorizationError } from '@/application/errors/AuthorizationError';
import { withErrorMapping } from '@/interface-adapters/http/with-error-mapping';
import { ok, created } from '@/interface-adapters/http/api-response';
import { CreateProyekSchema, ProyekListQuerySchema } from '@/shared/validations/proyek.validation';
import { auth } from '@/infrastructure/auth/auth';
import { getPegawaiIdFromSession } from '@/shared/utils/check-authorization';
import { evaluateProyekAccessPolicy } from '@/application/policies/access-proyek-policy';
import { invalidatePlanningViews } from '@/infrastructure/cache/api-cache-invalidation';
import { buildPaginationMeta } from '@/shared/utils/pagination';
import { buildProyekListScope } from '@/shared/utils/api-list-scope';
import { toProyekListItemDto } from './proyek-list.dto';

function parseListQuery(searchParams: URLSearchParams) {
  return ProyekListQuerySchema.safeParse({
    rkKetuaId: searchParams.get('rkKetuaId') || undefined,
    picId: searchParams.get('picId') || undefined,
    search: searchParams.get('search') || undefined,
    status: searchParams.get('status') || undefined,
    page: searchParams.get('page') || undefined,
    limit: searchParams.get('limit') || undefined,
  });
}

// GET /api/v1/proyek - List all proyek with relations
/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const query = parseListQuery(request.nextUrl.searchParams);
    if (!query.success) {
      throw new ValidationError('Invalid filters', query.error.errors);
    }
    const { rkKetuaId, picId, search, status, page, limit } = query.data;

    const filters: Prisma.ProyekWhereInput = {
      ...(rkKetuaId ? { rkKetuaId } : {}),
      ...(picId ? { pics: { some: { pegawaiId: picId } } } : {}),
      ...(status ? { status } : {}),
      ...(search
        ? {
            OR: [
              { code: { contains: search, mode: 'insensitive' } },
              { name: { contains: search, mode: 'insensitive' } },
              { description: { contains: search, mode: 'insensitive' } },
              { pics: { some: { pegawai: { namaLengkap: { contains: search, mode: 'insensitive' } } } } },
            ],
          }
        : {}),
      deletedAt: null,
    };
    const where: Prisma.ProyekWhereInput = {
      AND: [filters, buildProyekListScope(session)],
    };

    const [data, total] = await Promise.all([
      prisma.proyek.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          rkKetuaId: true,
          code: true,
          name: true,
          description: true,
          status: true,
          startDate: true,
          endDate: true,
          sortOrder: true,
          createdAt: true,
          updatedAt: true,
          rkKetua: {
            select: {
              id: true,
              code: true,
              name: true,
              tim: { select: { id: true, name: true } },
            },
          },
          pics: {
            select: {
              isPrimary: true,
              pegawaiId: true,
              pegawai: {
                select: { id: true, namaLengkap: true, jabatan: true },
              },
            },
            orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
          },
          _count: { select: { rkAnggota: true } },
        },
      }),
      prisma.proyek.count({ where }),
    ]);
    const pagination = buildPaginationMeta({ page, limit, total });

    return ok(data.map(toProyekListItemDto), { total, pagination });
  });
}

// POST /api/v1/proyek - Create new proyek
/** POST — Membuat resource. */
export async function POST(request: NextRequest) {
  return withErrorMapping(async () => {
    const session = await auth();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) {
      return NextResponse.json({ error: 'Pegawai not found in session' }, { status: 401 });
    }

    const body = await request.json();
    const validation = CreateProyekSchema.safeParse(body);

    if (!validation.success) {
      throw new ValidationError('Validation failed', validation.error.errors);
    }

    const decision = await evaluateProyekAccessPolicy(prisma, pegawaiId, validation.data.rkKetuaId);
    if (!decision.allowed) {
      throw new AuthorizationError(decision.reason || 'Forbidden');
    }

    const useCase = resolveCreateProyekUseCase();
    const result = await useCase.execute(validation.data);

    if (!result.success) {
      throw new ValidationError(result.error ?? 'Gagal membuat proyek');
    }

    // Trigger Notification
    if (result.proyek) {
      const picPegawai = await prisma.pegawai.findUnique({
        where: { id: validation.data.picId },
        select: { userId: true }
      });
      if (picPegawai?.userId) {
        const { createNotification } = await import('@/application/services/notification-service');
        await createNotification(
          picPegawai.userId,
          'Ditugaskan Sebagai PIC Proyek',
          `Anda ditugaskan sebagai PIC untuk proyek baru: "${result.proyek.name}" (${result.proyek.code}).`,
          '/proyek'
        ).catch(err => console.error(err));
      }
    }

    await invalidatePlanningViews();

    return created(result.proyek?.toJSON());
  });
}
