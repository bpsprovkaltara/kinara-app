/**
 * Modul: API: /api/v1/siklus-penugasan
 * Tanggung jawab: Route handler REST; auth + validasi Zod + use case.
 */

import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/infrastructure/auth/auth';
import {
  createSiklusSchema,
  listSiklusSchema,
} from '@/shared/validations/siklus-penugasan.validation';
import {
  resolveCreateSiklusPenugasanUseCase,
  resolveListSiklusPenugasanUseCase,
} from '@/application/composition/siklus-penugasan';
import { prisma } from '@/infrastructure/database/prisma/client';
import { isAdminOrHR } from '@/application/policies/role-policy';
import { unwrap } from '@/interface-adapters/http/unwrap';
import { mapErrorToHttp } from '@/interface-adapters/http/map-error-to-http';
import { getPegawaiIdFromSession } from '@/interface-adapters/http/session';
import { isKetuaTim } from '@/application/policies/team-membership';

/** GET — Daftar/filter resource. */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const sp = request.nextUrl.searchParams;
    const query = listSiklusSchema.safeParse({
      timId: sp.get('timId') || undefined,
      timIds: sp.get('timIds') || undefined,
      jenis: sp.get('jenis') || undefined,
      status: sp.get('status') || undefined,
      periodeKinerjaId: sp.get('periodeKinerjaId') || undefined,
    });
    if (!query.success) {
      return NextResponse.json(
        { error: 'Invalid filters', details: query.error.errors },
        { status: 400 },
      );
    }
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const filters = { ...query.data };
    if (!isAdminOrHR(session)) {
      const requestedTimIds = [
        ...(filters.timId ? [filters.timId] : []),
        ...(filters.timIds ?? []),
      ];
      const memberships = await prisma.anggotaTim.findMany({
        where: {
          pegawaiId,
          deletedAt: null,
          ...(requestedTimIds.length > 0 ? { timId: { in: requestedTimIds } } : {}),
        },
        select: { timId: true },
      });
      const accessibleTimIds = memberships.map((m) => m.timId);

      if (requestedTimIds.length > 0) {
        const accessible = new Set(accessibleTimIds);
        const hasForbiddenTim = requestedTimIds.some((timId) => !accessible.has(timId));
        if (hasForbiddenTim) {
          return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
        }
      } else {
        if (accessibleTimIds.length === 0) {
          return NextResponse.json({ success: true, data: [], total: 0 });
        }
        filters.timIds = accessibleTimIds;
      }
    }

    const useCase = resolveListSiklusPenugasanUseCase();
    const result = unwrap(await useCase.execute(filters));

    return NextResponse.json({
      success: true,
      data: result.data.map((s) => s.toJSON()),
      total: result.total,
    });
  } catch (error) {
    console.error('List siklus error:', error);
    return mapErrorToHttp(error);
  }
}

/** POST — Membuat resource. */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const pegawaiId = getPegawaiIdFromSession(session);
    if (!pegawaiId) return NextResponse.json({ error: 'Pegawai not found' }, { status: 401 });

    const body = await request.json();
    const v = createSiklusSchema.safeParse(body);
    if (!v.success) {
      return NextResponse.json({ error: 'Validation failed', details: v.error.errors }, { status: 400 });
    }

    const ketua = await isKetuaTim(prisma, pegawaiId, v.data.timId);
    if (!ketua) return NextResponse.json({ error: 'Hanya ketua tim yang dapat membuat siklus' }, { status: 403 });

    const useCase = resolveCreateSiklusPenugasanUseCase();
    const result = unwrap(await useCase.execute({
      timId: v.data.timId,
      periodeKinerjaId: v.data.periodeKinerjaId,
      jenis: v.data.jenis,
      startDate: new Date(v.data.startDate),
      endDate: new Date(v.data.endDate),
      releaseDeadline: v.data.releaseDeadline ? new Date(v.data.releaseDeadline) : null,
    }));

    return NextResponse.json({ success: true, data: result.siklus?.toJSON() }, { status: 201 });
  } catch (error) {
    console.error('Create siklus error:', error);
    return mapErrorToHttp(error);
  }
}
