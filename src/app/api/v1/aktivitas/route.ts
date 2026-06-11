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
    pegawaiId: searchParams.get('pegawaiId') || undefined,
    timId: searchParams.get('timId') || undefined,
    siklusId: searchParams.get('siklusId') || undefined,
    status: searchParams.get('status') || undefined,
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
    const {
      rkAnggotaId,
      kegiatanId,
      pegawaiId: assignedPegawaiId,
      timId,
      siklusId,
      status,
      search,
      page,
      limit,
    } = query.data;

    const filterParts: Prisma.AktivitasWhereInput[] = [{ deletedAt: null }];
    if (rkAnggotaId) filterParts.push({ rkAnggotaId });
    if (kegiatanId) filterParts.push({ kegiatanId });
    if (siklusId) filterParts.push({ siklusId });
    if (status) filterParts.push({ status });
    if (search) {
      filterParts.push({
        OR: [
          { code: { contains: search, mode: 'insensitive' } },
          { name: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
          { kegiatan: { code: { contains: search, mode: 'insensitive' } } },
          { kegiatan: { name: { contains: search, mode: 'insensitive' } } },
          { rkAnggota: { code: { contains: search, mode: 'insensitive' } } },
          { rkAnggota: { name: { contains: search, mode: 'insensitive' } } },
        ],
      });
    }
    if (assignedPegawaiId) {
      filterParts.push({
        rkAnggota: {
          anggota: { some: { pegawaiId: assignedPegawaiId, deletedAt: null } },
        },
      });
    }
    if (timId) {
      // Filter via relasi: Aktivitas → RKAnggota → Proyek → RKKetua → Tim.
      filterParts.push({ rkAnggota: { proyek: { rkKetua: { timId } } } });
    }

    const filters: Prisma.AktivitasWhereInput = { AND: filterParts };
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
          output: true,
          jumlahTarget: true,
          satuanTarget: true,
          buktiUrl: true,
          buktiFilePath: true,
          startDate: true,
          dueDate: true,
          completedAt: true,
          rentangNilai: true,
          dinilaiById: true,
          dinilaiAt: true,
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
              // Relasi ke tim: RKAnggota → Proyek → RKKetua → Tim
              proyek: {
                select: {
                  id: true,
                  rkKetua: { select: { timId: true, tim: { select: { id: true, name: true } } } },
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

    if (v.data.siklusId && v.data.dueDate) {
      const siklus = await prisma.siklusPenugasan.findFirst({
        where: { id: v.data.siklusId, deletedAt: null },
        select: { startDate: true, endDate: true },
      });
      if (!siklus) {
        return NextResponse.json({ error: 'Siklus penugasan tidak ditemukan' }, { status: 404 });
      }
      const dueDate = new Date(v.data.dueDate);
      if (Number.isNaN(dueDate.getTime())) {
        return NextResponse.json({ error: 'Format dueDate tidak valid' }, { status: 400 });
      }
      const due = dueDate.toISOString().slice(0, 10);
      const start = siklus.startDate.toISOString().slice(0, 10);
      const end = siklus.endDate.toISOString().slice(0, 10);
      if (due < start || due > end) {
        return NextResponse.json(
          { error: 'dueDate aktivitas harus berada dalam rentang siklus' },
          { status: 400 },
        );
      }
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
